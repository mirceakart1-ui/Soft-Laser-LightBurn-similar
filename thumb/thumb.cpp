// BurnCraft Studio – previzualizare în Windows Explorer pentru proiectele .lcp
// Fișierul .lcp e JSON; programul salvează la începutul lui "thumb": "data:image/png;base64,..."
// (desenul + logo-ul în colț). Acest DLL citește acea imagine și o dă Explorer-ului ca miniatură.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shlwapi.h>
#include <thumbcache.h>
#include <wincodec.h>
#include <wincrypt.h>
#include <new>
#include <string>
#include <stdarg.h>

// {6B3F1C2A-8E4D-4C59-9A61-2F7B0C5D8E31}
static const CLSID CLSID_BurnCraftThumb = { 0x6b3f1c2a, 0x8e4d, 0x4c59, { 0x9a, 0x61, 0x2f, 0x7b, 0x0c, 0x5d, 0x8e, 0x31 } };
static LONG g_refs = 0;
// jurnal de diagnostic: %TEMP%\BurnCraftThumb.log (arată dacă Windows încarcă miniaturile și ce se întâmplă)
static void logf(const char *fmt, ...) {
  char path[MAX_PATH]; DWORD n = GetTempPathA(MAX_PATH, path); if (!n || n > MAX_PATH - 24) return; lstrcatA(path, "BurnCraftThumb.log");
  HANDLE h = CreateFileA(path, FILE_APPEND_DATA, FILE_SHARE_READ | FILE_SHARE_WRITE, nullptr, OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr); if (h == INVALID_HANDLE_VALUE) return;
  if (GetFileSize(h, nullptr) > 200000) { CloseHandle(h); return; }
  SYSTEMTIME t; GetLocalTime(&t); char buf[600]; int k = wsprintfA(buf, "%04d-%02d-%02d %02d:%02d:%02d  ", t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond);
  va_list a; va_start(a, fmt); k += wvsprintfA(buf + k, fmt, a); va_end(a); buf[k++] = '\r'; buf[k++] = '\n';
  DWORD w; WriteFile(h, buf, k, &w, nullptr); CloseHandle(h);
}
// IThumbnailProvider (lipsește din bibliotecile mingw)
static const IID IID_IThumbnailProvider_ = { 0xe357fccd, 0xa995, 0x4576, { 0xb0, 0x1f, 0x23, 0x46, 0x30, 0x15, 0x4e, 0x96 } };

static HRESULT decodePng(const BYTE *data, DWORD len, UINT cx, HBITMAP *out) {
  IWICImagingFactory *f = nullptr; IWICStream *st = nullptr; IWICBitmapDecoder *dec = nullptr; IWICBitmapFrameDecode *fr = nullptr;
  IWICBitmapScaler *sc = nullptr; IWICFormatConverter *cv = nullptr;
  HRESULT hr = CoCreateInstance(CLSID_WICImagingFactory, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&f));
  if (SUCCEEDED(hr)) hr = f->CreateStream(&st);
  if (SUCCEEDED(hr)) hr = st->InitializeFromMemory(const_cast<BYTE *>(data), len);
  if (SUCCEEDED(hr)) hr = f->CreateDecoderFromStream(st, nullptr, WICDecodeMetadataCacheOnDemand, &dec);
  if (SUCCEEDED(hr)) hr = dec->GetFrame(0, &fr);
  UINT w = 0, h = 0; if (SUCCEEDED(hr)) hr = fr->GetSize(&w, &h);
  UINT tw = cx, th = cx;
  if (SUCCEEDED(hr) && w && h) { if (w >= h) th = (UINT)((double)h * cx / w); else tw = (UINT)((double)w * cx / h); if (!tw) tw = 1; if (!th) th = 1; }
  if (SUCCEEDED(hr)) hr = f->CreateBitmapScaler(&sc);
  if (SUCCEEDED(hr)) hr = sc->Initialize(fr, tw, th, WICBitmapInterpolationModeFant);
  if (SUCCEEDED(hr)) hr = f->CreateFormatConverter(&cv);
  if (SUCCEEDED(hr)) hr = cv->Initialize(sc, GUID_WICPixelFormat32bppPBGRA, WICBitmapDitherTypeNone, nullptr, 0, WICBitmapPaletteTypeCustom);
  if (SUCCEEDED(hr)) {
    BITMAPINFO bi = {}; bi.bmiHeader.biSize = sizeof(bi.bmiHeader); bi.bmiHeader.biWidth = tw; bi.bmiHeader.biHeight = -(LONG)th;
    bi.bmiHeader.biPlanes = 1; bi.bmiHeader.biBitCount = 32; bi.bmiHeader.biCompression = BI_RGB;
    void *bits = nullptr; HBITMAP hb = CreateDIBSection(nullptr, &bi, DIB_RGB_COLORS, &bits, nullptr, 0);
    if (!hb) hr = E_OUTOFMEMORY;
    else { hr = cv->CopyPixels(nullptr, tw * 4, tw * 4 * th, (BYTE *)bits); if (SUCCEEDED(hr)) *out = hb; else DeleteObject(hb); }
  }
  if (cv) cv->Release(); if (sc) sc->Release(); if (fr) fr->Release(); if (dec) dec->Release(); if (st) st->Release(); if (f) f->Release();
  return hr;
}

class Thumb : public IThumbnailProvider, public IInitializeWithStream {
  LONG refs = 1; IStream *stream = nullptr;
public:
  Thumb() { InterlockedIncrement(&g_refs); }
  virtual ~Thumb() { if (stream) stream->Release(); InterlockedDecrement(&g_refs); }
  IFACEMETHODIMP QueryInterface(REFIID riid, void **ppv) {
    if (!ppv) return E_POINTER;
    if (riid == IID_IUnknown || riid == IID_IThumbnailProvider_) *ppv = static_cast<IThumbnailProvider *>(this);
    else if (riid == IID_IInitializeWithStream) *ppv = static_cast<IInitializeWithStream *>(this);
    else { *ppv = nullptr; return E_NOINTERFACE; }
    AddRef(); return S_OK;
  }
  IFACEMETHODIMP_(ULONG) AddRef() { return InterlockedIncrement(&refs); }
  IFACEMETHODIMP_(ULONG) Release() { LONG r = InterlockedDecrement(&refs); if (!r) delete this; return r; }
  IFACEMETHODIMP Initialize(IStream *s, DWORD) { logf("Initialize"); if (stream) return HRESULT_FROM_WIN32(ERROR_ALREADY_INITIALIZED); stream = s; stream->AddRef(); return S_OK; }
  IFACEMETHODIMP GetThumbnail(UINT cx, HBITMAP *phbmp, WTS_ALPHATYPE *pdwAlpha) {
    if (!stream || !phbmp) return E_UNEXPECTED;
    // format nou: fișierul .bcs e o imagine PNG cu proiectul într-un bloc „bcPr”; păstrăm doar imaginea
    { LARGE_INTEGER z = {}; stream->Seek(z, STREAM_SEEK_SET, nullptr); }
    BYTE sig[8]; ULONG got = 0;
    if (SUCCEEDED(stream->Read(sig, 8, &got)) && got == 8 && sig[0] == 0x89 && sig[1] == 'P' && sig[2] == 'N' && sig[3] == 'G') {
      std::string png((const char *)sig, 8);
      for (int guard = 0; guard < 100000; guard++) {
        BYTE hd[8]; if (FAILED(stream->Read(hd, 8, &got)) || got != 8) break;
        DWORD len = (hd[0] << 24) | (hd[1] << 16) | (hd[2] << 8) | hd[3];
        if (hd[4] == 'b' && hd[5] == 'c' && hd[6] == 'P' && hd[7] == 'r') { LARGE_INTEGER mv; mv.QuadPart = (LONGLONG)len + 4; stream->Seek(mv, STREAM_SEEK_CUR, nullptr); continue; }
        if (len > 64u * 1024 * 1024) break;
        size_t at = png.size(); png.append((const char *)hd, 8); png.resize(at + 8 + len + 4);
        ULONG want = len + 4, tot = 0; while (tot < want) { if (FAILED(stream->Read(&png[at + 8 + tot], want - tot, &got)) || !got) break; tot += got; }
        if (tot < want) break;
        if (hd[4] == 'I' && hd[5] == 'E' && hd[6] == 'N' && hd[7] == 'D') break;
      }
      HRESULT h2 = decodePng((const BYTE *)png.data(), (DWORD)png.size(), cx, phbmp); if (SUCCEEDED(h2) && pdwAlpha) *pdwAlpha = WTSAT_ARGB;
      logf("GetThumbnail PNG cx=%u imagine=%u octeti hr=0x%08X", cx, (unsigned)png.size(), (unsigned)h2); return h2;
    }
    { LARGE_INTEGER z = {}; stream->Seek(z, STREAM_SEEK_SET, nullptr); }
    // format vechi (JSON): miniatura e la începutul fișierului; citim cel mult 3 MB
    std::string buf; buf.resize(3 * 1024 * 1024); ULONG total = 0;
    while (total < buf.size()) { HRESULT r = stream->Read(&buf[total], (ULONG)(buf.size() - total), &got); if (FAILED(r) || !got) break; total += got; }
    buf.resize(total);
    logf("GetThumbnail JSON cx=%u citit=%u octeti", cx, (unsigned)total);
    const char *key = "\"thumb\":\"data:image/png;base64,"; size_t a = buf.find(key); if (a == std::string::npos) { logf("fisierul nu are miniatura (salvat cu o versiune veche?)"); return E_FAIL; }
    a += strlen(key); size_t b = buf.find('"', a); if (b == std::string::npos) { logf("miniatura nu se termina in primii 3 MB"); return E_FAIL; }
    DWORD n = 0; if (!CryptStringToBinaryA(buf.data() + a, (DWORD)(b - a), CRYPT_STRING_BASE64, nullptr, &n, nullptr, nullptr) || !n) return E_FAIL;
    std::string png; png.resize(n);
    if (!CryptStringToBinaryA(buf.data() + a, (DWORD)(b - a), CRYPT_STRING_BASE64, (BYTE *)&png[0], &n, nullptr, nullptr)) return E_FAIL;
    HRESULT hr = decodePng((const BYTE *)png.data(), n, cx, phbmp);
    if (SUCCEEDED(hr) && pdwAlpha) *pdwAlpha = WTSAT_ARGB;
    logf("miniatura %u octeti PNG, rezultat hr=0x%08X", (unsigned)n, (unsigned)hr);
    return hr;
  }
};

class Factory : public IClassFactory {
  LONG refs = 1;
public:
  IFACEMETHODIMP QueryInterface(REFIID riid, void **ppv) {
    if (riid == IID_IUnknown || riid == IID_IClassFactory) { *ppv = static_cast<IClassFactory *>(this); AddRef(); return S_OK; }
    *ppv = nullptr; return E_NOINTERFACE;
  }
  IFACEMETHODIMP_(ULONG) AddRef() { return InterlockedIncrement(&refs); }
  IFACEMETHODIMP_(ULONG) Release() { LONG r = InterlockedDecrement(&refs); if (!r) delete this; return r; }
  IFACEMETHODIMP CreateInstance(IUnknown *outer, REFIID riid, void **ppv) {
    if (outer) return CLASS_E_NOAGGREGATION;
    Thumb *t = new (std::nothrow) Thumb(); if (!t) return E_OUTOFMEMORY;
    HRESULT hr = t->QueryInterface(riid, ppv); t->Release(); return hr;
  }
  IFACEMETHODIMP LockServer(BOOL lock) { if (lock) InterlockedIncrement(&g_refs); else InterlockedDecrement(&g_refs); return S_OK; }
};

extern "C" HRESULT __stdcall DllGetClassObject(REFCLSID clsid, REFIID riid, void **ppv) {
  logf("DllGetClassObject"); if (clsid != CLSID_BurnCraftThumb) return CLASS_E_CLASSNOTAVAILABLE;
  Factory *f = new (std::nothrow) Factory(); if (!f) return E_OUTOFMEMORY;
  HRESULT hr = f->QueryInterface(riid, ppv); f->Release(); return hr;
}
extern "C" HRESULT __stdcall DllCanUnloadNow() { return g_refs == 0 ? S_OK : S_FALSE; }
BOOL WINAPI DllMain(HINSTANCE h, DWORD reason, LPVOID) { if (reason == DLL_PROCESS_ATTACH) DisableThreadLibraryCalls(h); return TRUE; }
