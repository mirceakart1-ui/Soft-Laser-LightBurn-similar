Unicode true
SetCompressor /SOLID lzma
!ifndef VER
  !define VER "3.6.0"
!endif
!ifndef SRC
  !define SRC "dist\win-unpacked"
!endif
!ifndef ICO
  !define ICO "."
!endif
!ifndef OUTDIR
  !define OUTDIR "dist"
!endif
!define APP "BurnCraft Studio"
!define EXE "BurnCraft Studio.exe"
!define PROGID "BurnCraft.Proiect"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\BurnCraft Studio"
!define THUMB "{6B3F1C2A-8E4D-4C59-9A61-2F7B0C5D8E31}"
!define TPKEY "{e357fccd-a995-4576-b01f-234630154e96}"
!define OLDKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\LaserCerc"

Name "${APP} ${VER}"
Caption "Instalare ${APP} ${VER}"
OutFile "${OUTDIR}/BurnCraft-Studio-Instalare-${VER}.exe"
Icon "${ICO}/burncraft.ico"
UninstallIcon "${ICO}/burncraft.ico"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\${APP}"
ShowInstDetails nevershow
ShowUninstDetails nevershow
AutoCloseWindow true
BrandingText "${APP} – Palatul Copiilor Timișoara"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "Instalare ${APP}"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "ProductVersion" "${VER}"
VIAddVersionKey "CompanyName" "Mircea Olar"
VIAddVersionKey "LegalCopyright" "Mircea Olar"

Page instfiles
UninstPage instfiles

Section "${APP}"
  ; închide programul dacă rulează (și varianta veche LaserCerc), fără fereastră de consolă
  System::Call 'kernel32::WinExec(t "taskkill /F /IM $\"${EXE}$\" /IM LaserCerc.exe", i 0) i .r0'
  Sleep 1200
  ; LaserCerc (numele vechi) e înlocuit: ștergem vechea instalare, scurtăturile și asocierile ei
  RMDir /r "$LOCALAPPDATA\Programs\LaserCerc"
  Delete "$DESKTOP\LaserCerc.lnk"
  RMDir /r "$SMPROGRAMS\LaserCerc"
  DeleteRegKey HKCU "Software\Classes\LaserCerc.Proiect"
  DeleteRegKey HKCU "Software\Classes\Applications\LaserCerc.exe"
  DeleteRegKey HKCU "${OLDKEY}"
  DeleteRegValue HKCU "Software\Classes\.svg\OpenWithProgids" "LaserCerc.Proiect"
  DeleteRegValue HKCU "Software\Classes\.dxf\OpenWithProgids" "LaserCerc.Proiect"
  DeleteRegValue HKCU "Software\Classes\.gcode\OpenWithProgids" "LaserCerc.Proiect"
  DeleteRegValue HKCU "Software\Classes\.nc\OpenWithProgids" "LaserCerc.Proiect"

  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "${SRC}\*"
  File "${ICO}/burncraft.ico"
  File "${ICO}/burncraft-fisier.ico"
  SetOverwrite try
  File "${ICO}/BurnCraftThumb.dll"
  SetOverwrite on
  WriteUninstaller "$INSTDIR\Dezinstalare.exe"

  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\burncraft.ico" 0
  CreateDirectory "$SMPROGRAMS\${APP}"
  CreateShortcut "$SMPROGRAMS\${APP}\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\burncraft.ico" 0
  CreateShortcut "$SMPROGRAMS\${APP}\Dezinstalează ${APP}.lnk" "$INSTDIR\Dezinstalare.exe" "" "$INSTDIR\burncraft.ico" 0

  ; proiectele .bcs (și cele vechi .lcp) se deschid direct cu programul
  WriteRegStr HKCU "Software\Classes\.bcs" "" "${PROGID}"
  WriteRegStr HKCU "Software\Classes\.bcs" "Content Type" "application/x-burncraft"
  WriteRegStr HKCU "Software\Classes\.lcp" "" "${PROGID}"
  WriteRegStr HKCU "Software\Classes\.lcp" "Content Type" "application/x-burncraft"
  ; miniaturi în Explorer: desenul din proiect, cu logo-ul în colț
  WriteRegStr HKCU "Software\Classes\CLSID\${THUMB}" "" "BurnCraft Studio – miniatură proiect"
  WriteRegStr HKCU "Software\Classes\CLSID\${THUMB}\InprocServer32" "" "$INSTDIR\BurnCraftThumb.dll"
  WriteRegStr HKCU "Software\Classes\CLSID\${THUMB}\InprocServer32" "ThreadingModel" "Apartment"
  WriteRegStr HKCU "Software\Classes\.bcs\ShellEx\${TPKEY}" "" "${THUMB}"
  WriteRegStr HKCU "Software\Classes\.lcp\ShellEx\${TPKEY}" "" "${THUMB}"
  WriteRegStr HKCU "Software\Classes\${PROGID}\ShellEx\${TPKEY}" "" "${THUMB}"
  WriteRegStr HKCU "Software\Classes\${PROGID}" "TypeOverlay" ""
  WriteRegStr HKCU "Software\Classes\${PROGID}" "" "Proiect ${APP}"
  WriteRegStr HKCU "Software\Classes\${PROGID}\DefaultIcon" "" "$INSTDIR\burncraft-fisier.ico"
  WriteRegStr HKCU "Software\Classes\${PROGID}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  ; apare la „Deschide cu” pentru desene și G-code, fără să schimbe programul implicit
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}" "FriendlyAppName" "${APP}"
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".bcs" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".lcp" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".svg" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".dxf" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".gcode" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".nc" ""
  WriteRegStr HKCU "Software\Classes\.svg\OpenWithProgids" "${PROGID}" ""
  WriteRegStr HKCU "Software\Classes\.dxf\OpenWithProgids" "${PROGID}" ""
  WriteRegStr HKCU "Software\Classes\.gcode\OpenWithProgids" "${PROGID}" ""
  WriteRegStr HKCU "Software\Classes\.nc\OpenWithProgids" "${PROGID}" ""

  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Mircea Olar – Palatul Copiilor Timișoara"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\burncraft.ico"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Dezinstalare.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  Exec '"$INSTDIR\${EXE}"'
SectionEnd

Section "Uninstall"
  System::Call 'kernel32::WinExec(t "taskkill /F /IM $\"${EXE}$\"", i 0) i .r0'
  Sleep 1200
  Delete "$DESKTOP\${APP}.lnk"
  RMDir /r "$SMPROGRAMS\${APP}"
  DeleteRegKey HKCU "Software\Classes\${PROGID}"
  DeleteRegKey HKCU "Software\Classes\Applications\${EXE}"
  DeleteRegKey HKCU "Software\Classes\CLSID\${THUMB}"
  DeleteRegKey HKCU "Software\Classes\.bcs"
  ReadRegStr $0 HKCU "Software\Classes\.lcp" ""
  StrCmp $0 "${PROGID}" 0 +2
    DeleteRegKey HKCU "Software\Classes\.lcp"
  DeleteRegValue HKCU "Software\Classes\.svg\OpenWithProgids" "${PROGID}"
  DeleteRegValue HKCU "Software\Classes\.dxf\OpenWithProgids" "${PROGID}"
  DeleteRegValue HKCU "Software\Classes\.gcode\OpenWithProgids" "${PROGID}"
  DeleteRegValue HKCU "Software\Classes\.nc\OpenWithProgids" "${PROGID}"
  DeleteRegKey HKCU "${UNKEY}"
  RMDir /r "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
