# BurnCraft Studio (laser software)

<img src="app/logo.png" width="160">

Program de gravură și tăiere laser pentru Windows, asemănător cu LightBurn, făcut pentru copiii de la Cercul de Grafică pe Calculator al Palatului Copiilor din Timișoara.

Funcționează cu lasere cu firmware **GRBL** conectate prin USB (testat pentru iKier K1 Pro și Sculpfun iCube; merge și cu Sculpfun, Atomstack, Ortur, Two Trees, NEJE etc.).

## Ce poate face

- **Desen:** linii, forme (dreptunghi, rotunjit, elipsă, triunghi, poligon, stea), text cu fonturile din Windows (îngroșat, înclinat, pe arc de cerc), editare pe noduri, foarfecă (trim), offset, sudare / scădere / intersecție, rotunjire și teșire colțuri, multiplicare în grilă și circulară, cod QR.
- **Import:** SVG (fiecare culoare pe alt strat), DXF (păstrează straturile cu numele lor, liniile ca obiecte separate, blocurile și dimensiunile reale în mm/inch), imagini (PNG, JPG, BMP), Image Trace (imagine → contur).
- **Laser:** straturi cu viteză / putere / treceri, linie și umplere, gravare imagini cu dithering, previzualizare traseu și timp, cadru, test de material cu previzualizare, conectare USB, deplasare (jog), Home, pauză / stop, ajustare viteză și putere din mers.
- **Interfață:** în stilul LightBurn, cu explicații animate pentru fiecare buton (ținând mouse-ul pe el), bare mutabile și insule plutitoare, meniu Vizualizare pentru ascuns butoane, „Mod ușor” pentru calculatoare slabe.
- **Limbă:** română sau engleză (meniul Limbă / Language).
- **Fișiere:** proiecte `.bcs` (se deschid cu dublu clic după instalare și au miniatură cu desenul în Explorer; merg și proiectele vechi `.lcp`), export SVG, salvare G-code.

## Instalare (pentru copii)

1. Descarcă instalatorul: **[BurnCraft-Studio-Instalare-3.7.7.exe](https://github.com/mirceakart1-ui/Soft-Laser-LightBurn-similar/raw/main/instalare/BurnCraft-Studio-Instalare-3.7.7.exe)**
2. Dă dublu clic pe el – se instalează singur, cu iconiță pe Desktop.
3. Ghidul pas cu pas: [`docs/Cum instalezi BurnCraft Studio.pdf`](docs/Cum%20instalezi%20BurnCraft%20Studio.pdf)

Programul nu e semnat digital, așa că Windows poate afișa „Windows protected your PC”: apasă **More info → Run anyway** (sau, înainte, clic dreapta pe fișier → **Properties → Unblock**).

## Pentru dezvoltare

Ai nevoie de [Node.js](https://nodejs.org) 20+.

```bash
npm install
npm start            # pornește aplicația
npm run build        # face dist/win-unpacked (programul gata de rulat)
npm run portabil     # un singur .exe portabil
npm run installer    # instalatorul (are nevoie de NSIS / makensis)
```

Structura:

| Fișier | Ce conține |
|---|---|
| `main.js`, `preload.js` | procesul Electron: fereastra, portul serial, deschiderea fișierelor `.lcp` |
| `app/editor.js` | zona de lucru: desen, selecție, noduri, foarfecă, operații pe forme |
| `app/ui.js` | meniuri, bare, dialoguri, panoul Laser, tastatură |
| `app/geometry.js` | geometrie: curbe Bézier, text, offset, operații booleene |
| `app/gcode.js` | generare G-code și prelucrare imagini (dithering) |
| `app/serial.js` | comunicarea cu laserul GRBL |
| `app/importers.js` | import SVG / DXF |
| `app/tipdemos.js`, `app/laserhelp.js` | animațiile și explicațiile din tooltip-uri |
| `app/layout.js`, `app/custom.js`, `app/ux.js`, `app/spin.js` | bare mutabile, Vizualizare, comenzi indisponibile, săgeți la câmpuri |
| `installer.nsi` | scriptul instalatorului Windows |
| `thumb/` | miniaturile din Explorer pentru fișierele `.bcs` (DLL Windows, se compilează cu `npm run thumb`) |

Autor: Mircea Olar – Palatul Copiilor Timișoara
