// Comunicare GRBL prin Web Serial (protocol cu numărare de caractere)
'use strict';
class Grbl {
  constructor() {
    this.port = null; this.reader = null; this.writer = null;
    this.rxBuf = ''; this.queue = []; this.inFlight = []; this.bufSize = 120;
    this.job = null; this.status = { state: 'off' }; this.wco = [0, 0, 0];
    this.onLine = () => {}; this.onStatus = () => {}; this.onJob = () => {}; this.onLog = () => {};
    this.poll = null; this.enc = new TextEncoder();
  }
  get connected() { return !!this.port; }

  async connect(baud = 115200, known) {
    if (!('serial' in navigator)) throw new Error('Web Serial nu este disponibil');
    const port = known || await navigator.serial.requestPort();
    await port.open({ baudRate: baud, bufferSize: 4096 });
    this.port = port;
    this.writer = port.writable.getWriter();
    this.readLoop();
    this.status = { state: 'Conectare' }; this.onStatus(this.status);
    await this.realtime('\x18'); // reset soft -> mesaj de bun venit
    this.poll = setInterval(() => { if (this.port) this.realtime('?'); }, 250);
    port.addEventListener('disconnect', () => this.cleanup('Laserul a fost deconectat'));
  }
  async disconnect() {
    try { if (this.job) await this.stop(); } catch (e) {}
    try { this.reader && await this.reader.cancel(); } catch (e) {}
    try { this.writer && this.writer.releaseLock(); } catch (e) {}
    try { this.port && await this.port.close(); } catch (e) {}
    this.cleanup('Deconectat');
  }
  cleanup(msg) {
    clearInterval(this.poll); this.poll = null;
    this.port = null; this.reader = null; this.writer = null;
    this.queue = []; this.inFlight = [];
    if (this.job) { this.job = null; this.onJob({ done: true, aborted: true }); }
    this.status = { state: 'off' }; this.onStatus(this.status); this.onLog(msg, 'info');
  }
  async readLoop() {
    const dec = new TextDecoder();
    while (this.port && this.port.readable) {
      this.reader = this.port.readable.getReader();
      try {
        while (true) {
          const { value, done } = await this.reader.read();
          if (done) break;
          this.rxBuf += dec.decode(value, { stream: true });
          let k;
          while ((k = this.rxBuf.search(/\r?\n/)) >= 0) {
            const line = this.rxBuf.slice(0, k).trim(); this.rxBuf = this.rxBuf.slice(k + 1).replace(/^\n/, '');
            if (line) this.handle(line);
          }
        }
      } catch (e) { this.onLog('Eroare citire: ' + e.message, 'err'); }
      finally { try { this.reader.releaseLock(); } catch (e) {} }
      break;
    }
  }
  handle(line) {
    if (this.capture) { if (/^\$\d+=/.test(line)) { this.capture.lines.push(line); return; } if (line === 'ok') { const c = this.capture; this.capture = null; this.inFlight.shift(); c.resolve(c.lines); this.pump(); return; } }
    if (line.startsWith('<')) { this.parseStatus(line); return; }
    if (line === 'ok' || line.startsWith('error')) {
      const sent = this.inFlight.shift();
      if (line.startsWith('error')) {
        this.onLog(line + (sent ? '  ← ' + sent.cmd : '') + '  ' + Grbl.errorText(line), 'err');
        if (this.job && sent && sent.job) { this.onLog('Lucrarea a fost oprită din cauza erorii.', 'err'); this.stop(); return; }
      }
      if (sent && sent.job && this.job) { this.job.acked++; this.reportJob(); }
      this.pump(); return;
    }
    if (line.startsWith('Grbl') || line.startsWith('[MSG') ) { this.inFlight = []; this.pump(); }
    if (line.startsWith('ALARM')) { this.onLog(line + '  ' + Grbl.alarmText(line), 'err'); if (this.job) { this.job = null; this.queue = []; this.inFlight = []; this.onJob({ done: true, aborted: true }); } }
    this.onLog(line, 'rx');
  }
  parseStatus(line) {
    const body = line.slice(1, -1).split('|');
    const st = { state: body[0].split(':')[0] };
    for (const f of body.slice(1)) {
      const [k, v] = f.split(':'); if (!v) continue;
      const n = v.split(',').map(parseFloat);
      if (k === 'MPos') st.mpos = n; else if (k === 'WPos') st.wpos = n; else if (k === 'WCO') this.wco = n; else if (k === 'FS') st.fs = n; else if (k === 'Ov') this.ov = n; else if (k === 'Bf') st.bf = n;
    }
    if (st.mpos && !st.wpos) st.wpos = st.mpos.map((v, i) => v - (this.wco[i] || 0));
    st.ov = this.ov; this.status = st; this.onStatus(st);
  }
  async write(str) { if (this.writer) await this.writer.write(typeof str === 'string' ? this.enc.encode(str) : str); }
  async realtime(ch) { await this.write(ch); }
  send(cmd, fromJob = false) {
    cmd = cmd.replace(/;.*$/, '').trim(); if (!cmd) { if (fromJob && this.job) { this.job.acked++; } return; }
    this.queue.push({ cmd, job: fromJob }); this.pump();
  }
  pump() {
    let used = this.inFlight.reduce((a, s) => a + s.cmd.length + 1, 0);
    while (this.queue.length && used + this.queue[0].cmd.length + 1 <= this.bufSize) {
      const s = this.queue.shift(); this.inFlight.push(s); used += s.cmd.length + 1;
      this.write(s.cmd + '\n');
      if (!s.job) this.onLog(s.cmd, 'tx');
    }
    if (this.job) this.feedJob();
  }
  // Lucrare: alimentăm coada treptat ca să nu ținem 100.000 de linii în memorie de două ori
  runJob(lines) {
    const clean = lines.map(l => l.replace(/;.*$/, '').trim()).filter(Boolean);
    this.job = { lines: clean, next: 0, acked: 0, total: clean.length, t0: Date.now() };
    this.onLog('Start lucrare: ' + clean.length + ' linii', 'info');
    this.feedJob(); this.pump();
  }
  feedJob() {
    const j = this.job; if (!j) return;
    while (j.next < j.total && this.queue.length < 50) this.queue.push({ cmd: j.lines[j.next++], job: true });
    if (j.acked >= j.total) { const t = (Date.now() - j.t0) / 1000; this.job = null; this.onJob({ done: true, seconds: t }); }
  }
  reportJob() { if (this.job) this.onJob({ acked: this.job.acked, total: this.job.total, seconds: (Date.now() - this.job.t0) / 1000 }); }
  async pause() { await this.realtime('!'); }
  async resume() { await this.realtime('~'); }
  async stop() {
    const had = !!this.job;
    this.job = null; this.queue = []; this.inFlight = [];
    await this.realtime('!');
    await new Promise(r => setTimeout(r, 120));
    await this.realtime('\x18');
    if (had) this.onJob({ done: true, aborted: true });
  }
  readSettings() {
    return new Promise((resolve, reject) => {
      if (!this.port) return reject(new Error('neconectat'));
      this.capture = { lines: [], resolve };
      this.send('$$');
      setTimeout(() => { if (this.capture) { const c = this.capture; this.capture = null; resolve(c.lines); } }, 3000);
    });
  }
  async override(code) { await this.write(new Uint8Array([code])); }
  jog(dx, dy, f) { this.send(`$J=G91 G21 X${dx} Y${dy} F${f}`); }

  static errorText(l) {
    const t = { 1: 'comandă necunoscută', 2: 'valoare lipsă', 9: 'mașina e blocată în alarmă – apasă Deblochează', 15: 'deplasare peste limitele mașinii', 20: 'comandă G-code nesuportată', 22: 'lipsește viteza F', 24: 'comenzi conflictuale', 33: 'țintă invalidă' };
    const n = parseInt(l.split(':')[1]); return t[n] ? '(' + t[n] + ')' : '';
  }
  static alarmText(l) {
    const t = { 1: 'limită hardware atinsă', 2: 'deplasare în afara zonei de lucru', 3: 'resetare în timpul mișcării – apasă Deblochează', 8: 'homing eșuat', 9: 'homing eșuat – limitatorul nu a fost găsit' };
    const n = parseInt(l.split(':')[1]); return t[n] ? '(' + t[n] + ')' : '';
  }
}
