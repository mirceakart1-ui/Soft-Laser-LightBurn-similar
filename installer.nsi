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
!define WINTHUMB "{C7657C4A-9F68-40fa-A4DF-96BC08EB3551}"
!define TPKEY "{e357fccd-a995-4576-b01f-234630154e96}"
!define OLDKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\LaserCerc"

Name "${APP} ${VER}"
Caption "Instalare ${APP} ${VER}"
UninstallCaption "Dezinstalare ${APP}"
OutFile "${OUTDIR}/BurnCraft-Studio-Instalare-${VER}.exe"
Icon "${ICO}/burncraft.ico"
UninstallIcon "${ICO}/burncraft.ico"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\${APP}"
ShowInstDetails nevershow
ShowUninstDetails nevershow
AutoCloseWindow true
BrandingText "${APP} ${VER}  ·  Palatul Copiilor Timișoara"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "Instalare ${APP}"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "ProductVersion" "${VER}"
VIAddVersionKey "CompanyName" "Mircea Olar"
VIAddVersionKey "LegalCopyright" "Mircea Olar"


; ---------- aspectul instalatorului: întunecat, în stilul programului ----------
!include "WinMessages.nsh"
LoadLanguageFile "${NSISDIR}\Contrib\Language files\Romanian.nlf"
XPStyle on
SubCaption 3 " "
SubCaption 4 " "
AddBrandingImage top 64u
Function SetDark
  ; fereastra principală și zona din interior
  SetCtlColors $HWNDPARENT 0xE8E8E8 0x2B2B2B
  GetDlgItem $0 $HWNDPARENT 1028
  SetCtlColors $0 0x8A8A8A 0x2B2B2B
  GetDlgItem $0 $HWNDPARENT 1256
  SetCtlColors $0 0x8A8A8A 0x2B2B2B
  ; butoanele nu sunt necesare (se instalează singur)
  GetDlgItem $0 $HWNDPARENT 1
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 2
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 1035
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 1045
  ShowWindow $0 ${SW_HIDE}
FunctionEnd
Function .onGUIInit
  SetBrandingImage /RESIZETOFIT "$PLUGINSDIR\banner.bmp"
  Call SetDark
FunctionEnd
Function InstShow
  Call SetDark
  FindWindow $1 "#32770" "" $HWNDPARENT
  SetCtlColors $1 0xE8E8E8 0x2B2B2B
  GetDlgItem $0 $1 1006
  SetCtlColors $0 0xF0F0F0 0x2B2B2B
  GetDlgItem $0 $1 1016
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $1 1027
  ShowWindow $0 ${SW_HIDE}
  ; bara de progres portocalie pe fundal închis
  GetDlgItem $0 $1 1004
  System::Call 'uxtheme::SetWindowTheme(p $0, w " ", w " ")'
  SendMessage $0 0x0409 0 0x00248AF0
  SendMessage $0 0x2001 0 0x003C3C3C
FunctionEnd
Function .onInit
  InitPluginsDir
  File "/oname=$PLUGINSDIR\banner.bmp" "${ICO}/installer-banner.bmp"
FunctionEnd

Page instfiles "" InstShow
UninstPage instfiles un.InstShow

Section "${APP}"
  SetDetailsPrint textonly
  DetailPrint "Se pregătește instalarea…"
  SetDetailsPrint none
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

  SetDetailsPrint textonly
  DetailPrint "Se copiază programul pe calculator…"
  SetDetailsPrint none
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "${SRC}\*"
  File "${ICO}/burncraft.ico"
  File "${ICO}/burncraft-fisier.ico"
  SetOverwrite try
  File "${ICO}/BurnCraftThumb.dll"
  SetOverwrite on
  WriteUninstaller "$INSTDIR\Dezinstalare.exe"

  SetDetailsPrint textonly
  DetailPrint "Se creează iconița de pe Desktop și asocierile fișierelor…"
  SetDetailsPrint none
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
  ; fișierele .bcs sunt imagini PNG: folosim cititorul de miniaturi încorporat în Windows (Photo Thumbnail Provider),
  ; nu pe cel setat pentru .png – acela poate fi al altui program (Affinity, vizualizatoare foto) și refuză alte extensii
  StrCpy $2 ""
  SetRegView 64
  ReadRegStr $3 HKLM "Software\Classes\CLSID\${WINTHUMB}\InprocServer32" ""
  SetRegView 32
  StrCmp $3 "" 0 +2
  ReadRegStr $3 HKCR "CLSID\${WINTHUMB}\InprocServer32" ""
  StrCmp $3 "" +2 0
  StrCpy $2 "${WINTHUMB}"
  StrCmp $2 "" 0 +2
  ReadRegStr $2 HKCR "SystemFileAssociations\.png\ShellEx\${TPKEY}" ""
  StrCmp $2 "" 0 +2
  ReadRegStr $2 HKCR ".png\ShellEx\${TPKEY}" ""
  StrCmp $2 "" 0 +2
  StrCpy $2 "${THUMB}"
  WriteRegStr HKCU "Software\Classes\.bcs\ShellEx\${TPKEY}" "" "$2"
  WriteRegStr HKCU "Software\Classes\.lcp\ShellEx\${TPKEY}" "" "${THUMB}"
  WriteRegStr HKCU "Software\Classes\${PROGID}\ShellEx\${TPKEY}" "" "$2"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.bcs\ShellEx\${TPKEY}" "" "$2"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\.lcp\ShellEx\${TPKEY}" "" "${THUMB}"
  WriteRegStr HKCU "Software\Classes\${PROGID}" "TypeOverlay" ""
  WriteRegDWORD HKCU "Software\Classes\${PROGID}" "Treatment" 0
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
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".ngc" ""
  ; desenele DXF / SVG și fișierele G-code: BurnCraft Studio apare recomandat la „Deschide cu” și în Aplicații implicite
  !macro BC_TYPE PID DESC
    WriteRegStr HKCU "Software\Classes\${PID}" "" "${DESC}"
    WriteRegStr HKCU "Software\Classes\${PID}\DefaultIcon" "" "$INSTDIR\burncraft.ico"
    WriteRegStr HKCU "Software\Classes\${PID}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
    WriteRegStr HKCU "Software\Classes\${PID}\Application" "ApplicationName" "${APP}"
    WriteRegStr HKCU "Software\Classes\${PID}\Application" "ApplicationIcon" "$INSTDIR\burncraft.ico"
  !macroend
  !insertmacro BC_TYPE "BurnCraft.DXF" "Desen DXF"
  !insertmacro BC_TYPE "BurnCraft.SVG" "Desen SVG"
  !insertmacro BC_TYPE "BurnCraft.LAC" "Proiect Bambu Suite"
  !insertmacro BC_TYPE "BurnCraft.GCode" "Fișier G-code pentru laser"
  WriteRegStr HKCU "Software\Classes\.dxf\OpenWithProgids" "BurnCraft.DXF" ""
  WriteRegStr HKCU "Software\Classes\.svg\OpenWithProgids" "BurnCraft.SVG" ""
  WriteRegStr HKCU "Software\Classes\.lac\OpenWithProgids" "BurnCraft.LAC" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" ".lac" ""
  WriteRegStr HKCU "Software\${APP}\Capabilities\FileAssociations" ".lac" "BurnCraft.LAC"
  WriteRegStr HKCU "Software\Classes\.gcode\OpenWithProgids" "BurnCraft.GCode" ""
  WriteRegStr HKCU "Software\Classes\.nc\OpenWithProgids" "BurnCraft.GCode" ""
  WriteRegStr HKCU "Software\Classes\.ngc\OpenWithProgids" "BurnCraft.GCode" ""
  WriteRegStr HKCU "Software\Classes\.bcs\OpenWithProgids" "${PROGID}" ""
  DeleteRegValue HKCU "Software\Classes\.svg\OpenWithProgids" "${PROGID}"
  DeleteRegValue HKCU "Software\Classes\.dxf\OpenWithProgids" "${PROGID}"
  DeleteRegValue HKCU "Software\Classes\.gcode\OpenWithProgids" "${PROGID}"
  DeleteRegValue HKCU "Software\Classes\.nc\OpenWithProgids" "${PROGID}"
  ; înregistrat ca aplicație în Setări → Aplicații implicite
  WriteRegStr HKCU "Software\${APP}\Capabilities" "ApplicationName" "${APP}"
  WriteRegStr HKCU "Software\${APP}\Capabilities" "ApplicationDescription" "Program de gravură și tăiere laser (GRBL)"
  WriteRegStr HKCU "Software\${APP}\Capabilities" "ApplicationIcon" "$INSTDIR\burncraft.ico"
  WriteRegStr HKCU "Software\${APP}\Capabilities\FileAssociations" ".bcs" "${PROGID}"
  WriteRegStr HKCU "Software\${APP}\Capabilities\FileAssociations" ".lcp" "${PROGID}"
  WriteRegStr HKCU "Software\${APP}\Capabilities\FileAssociations" ".dxf" "BurnCraft.DXF"
  WriteRegStr HKCU "Software\${APP}\Capabilities\FileAssociations" ".svg" "BurnCraft.SVG"
  WriteRegStr HKCU "Software\${APP}\Capabilities\FileAssociations" ".gcode" "BurnCraft.GCode"
  WriteRegStr HKCU "Software\${APP}\Capabilities\FileAssociations" ".nc" "BurnCraft.GCode"
  WriteRegStr HKCU "Software\RegisteredApplications" "${APP}" "Software\${APP}\Capabilities"

  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Mircea Olar – Palatul Copiilor Timișoara"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\burncraft.ico"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Dezinstalare.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  System::Call 'kernel32::WinExec(t "ie4uinit.exe -show", i 0) i .r0'
  ; miniaturile vechi (iconițe) din memoria Explorer: le ștergem, se refac singure
  Delete "$LOCALAPPDATA\Microsoft\Windows\Explorer\thumbcache_*.db"
  SetDetailsPrint textonly
  DetailPrint "Gata! Se pornește BurnCraft Studio…"
  Sleep 900
  Exec '"$INSTDIR\${EXE}"'
SectionEnd

Function un.onInit
  InitPluginsDir
  File "/oname=$PLUGINSDIR\banner.bmp" "${ICO}/installer-banner.bmp"
FunctionEnd
Function un.onGUIInit
  SetBrandingImage /RESIZETOFIT "$PLUGINSDIR\banner.bmp"
  SetCtlColors $HWNDPARENT 0xE8E8E8 0x2B2B2B
FunctionEnd
Function un.InstShow
  SetCtlColors $HWNDPARENT 0xE8E8E8 0x2B2B2B
  FindWindow $1 "#32770" "" $HWNDPARENT
  SetCtlColors $1 0xE8E8E8 0x2B2B2B
  GetDlgItem $0 $1 1006
  SetCtlColors $0 0xF0F0F0 0x2B2B2B
  GetDlgItem $0 $1 1016
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $1 1027
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $1 1004
  System::Call 'uxtheme::SetWindowTheme(p $0, w " ", w " ")'
  SendMessage $0 0x0409 0 0x00248AF0
  SendMessage $0 0x2001 0 0x003C3C3C
FunctionEnd

Section "Uninstall"
  SetDetailsPrint textonly
  DetailPrint "Se dezinstalează BurnCraft Studio…"
  SetDetailsPrint none
  System::Call 'kernel32::WinExec(t "taskkill /F /IM $\"${EXE}$\"", i 0) i .r0'
  Sleep 1200
  Delete "$DESKTOP\${APP}.lnk"
  RMDir /r "$SMPROGRAMS\${APP}"
  DeleteRegKey HKCU "Software\Classes\${PROGID}"
  DeleteRegKey HKCU "Software\Classes\Applications\${EXE}"
  DeleteRegKey HKCU "Software\Classes\CLSID\${THUMB}"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.bcs"
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\.lcp\ShellEx\${TPKEY}"
  DeleteRegKey HKCU "Software\Classes\.bcs"
  ReadRegStr $0 HKCU "Software\Classes\.lcp" ""
  StrCmp $0 "${PROGID}" 0 +2
    DeleteRegKey HKCU "Software\Classes\.lcp"
  DeleteRegValue HKCU "Software\Classes\.svg\OpenWithProgids" "BurnCraft.SVG"
  DeleteRegValue HKCU "Software\Classes\.lac\OpenWithProgids" "BurnCraft.LAC"
  DeleteRegKey HKCU "Software\Classes\BurnCraft.LAC"
  DeleteRegValue HKCU "Software\Classes\.dxf\OpenWithProgids" "BurnCraft.DXF"
  DeleteRegValue HKCU "Software\Classes\.gcode\OpenWithProgids" "BurnCraft.GCode"
  DeleteRegValue HKCU "Software\Classes\.nc\OpenWithProgids" "BurnCraft.GCode"
  DeleteRegValue HKCU "Software\Classes\.ngc\OpenWithProgids" "BurnCraft.GCode"
  DeleteRegKey HKCU "Software\Classes\BurnCraft.DXF"
  DeleteRegKey HKCU "Software\Classes\BurnCraft.SVG"
  DeleteRegKey HKCU "Software\Classes\BurnCraft.GCode"
  DeleteRegKey HKCU "Software\${APP}"
  DeleteRegValue HKCU "Software\RegisteredApplications" "${APP}"
  DeleteRegKey HKCU "${UNKEY}"
  RMDir /r "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
