Unicode true
SetCompressor /SOLID lzma
!define APP "LaserCerc"
!ifndef VER
  !define VER "3.4.0"
!endif
!ifndef SRC
  !define SRC "dist\win-unpacked"
!endif
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\LaserCerc"

Name "LaserCerc ${VER}"
Caption "Instalare LaserCerc ${VER}"
OutFile "dist\LaserCerc-Instalare-${VER}.exe"
Icon "lasercerc.ico"
UninstallIcon "lasercerc.ico"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\LaserCerc"
ShowInstDetails nevershow
ShowUninstDetails nevershow
AutoCloseWindow true
BrandingText "LaserCerc – Palatul Copiilor Timișoara"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "LaserCerc"
VIAddVersionKey "FileDescription" "Instalare LaserCerc"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "ProductVersion" "${VER}"
VIAddVersionKey "CompanyName" "Mircea Olar"
VIAddVersionKey "LegalCopyright" "Mircea Olar"

Page instfiles
UninstPage instfiles

Section "LaserCerc"
  ; închide LaserCerc dacă rulează (fără fereastră de consolă)
  System::Call 'kernel32::WinExec(t "taskkill /F /IM LaserCerc.exe", i 0) i .r0'
  Sleep 1200
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "${SRC}\*"
  File "lasercerc.ico"
  File "lasercerc-fisier.ico"
  WriteUninstaller "$INSTDIR\Dezinstalare.exe"

  ; scurtături: Desktop + meniul Start
  CreateShortcut "$DESKTOP\LaserCerc.lnk" "$INSTDIR\LaserCerc.exe" "" "$INSTDIR\lasercerc.ico" 0
  CreateDirectory "$SMPROGRAMS\LaserCerc"
  CreateShortcut "$SMPROGRAMS\LaserCerc\LaserCerc.lnk" "$INSTDIR\LaserCerc.exe" "" "$INSTDIR\lasercerc.ico" 0
  CreateShortcut "$SMPROGRAMS\LaserCerc\Dezinstalează LaserCerc.lnk" "$INSTDIR\Dezinstalare.exe" "" "$INSTDIR\lasercerc.ico" 0

  ; fișierele .lcp se deschid direct cu LaserCerc
  WriteRegStr HKCU "Software\Classes\.lcp" "" "LaserCerc.Proiect"
  WriteRegStr HKCU "Software\Classes\.lcp" "Content Type" "application/x-lasercerc"
  WriteRegStr HKCU "Software\Classes\LaserCerc.Proiect" "" "Proiect LaserCerc"
  WriteRegStr HKCU "Software\Classes\LaserCerc.Proiect\DefaultIcon" "" "$INSTDIR\lasercerc-fisier.ico"
  WriteRegStr HKCU "Software\Classes\LaserCerc.Proiect\shell\open\command" "" '"$INSTDIR\LaserCerc.exe" "%1"'
  ; LaserCerc apare și la „Deschide cu” pentru desene și G-code (fără să schimbe programul implicit)
  WriteRegStr HKCU "Software\Classes\Applications\LaserCerc.exe\shell\open\command" "" '"$INSTDIR\LaserCerc.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\LaserCerc.exe" "FriendlyAppName" "LaserCerc"
  WriteRegStr HKCU "Software\Classes\Applications\LaserCerc.exe\SupportedTypes" ".lcp" ""
  WriteRegStr HKCU "Software\Classes\Applications\LaserCerc.exe\SupportedTypes" ".svg" ""
  WriteRegStr HKCU "Software\Classes\Applications\LaserCerc.exe\SupportedTypes" ".dxf" ""
  WriteRegStr HKCU "Software\Classes\Applications\LaserCerc.exe\SupportedTypes" ".gcode" ""
  WriteRegStr HKCU "Software\Classes\Applications\LaserCerc.exe\SupportedTypes" ".nc" ""
  WriteRegStr HKCU "Software\Classes\.svg\OpenWithProgids" "LaserCerc.Proiect" ""
  WriteRegStr HKCU "Software\Classes\.dxf\OpenWithProgids" "LaserCerc.Proiect" ""
  WriteRegStr HKCU "Software\Classes\.gcode\OpenWithProgids" "LaserCerc.Proiect" ""
  WriteRegStr HKCU "Software\Classes\.nc\OpenWithProgids" "LaserCerc.Proiect" ""

  ; apare în „Aplicații instalate” din Windows
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "LaserCerc"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Mircea Olar – Palatul Copiilor Timișoara"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\lasercerc.ico"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Dezinstalare.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1

  ; Windows reîmprospătează iconițele și asocierile
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ; pornește programul la final
  Exec '"$INSTDIR\LaserCerc.exe"'
SectionEnd

Section "Uninstall"
  System::Call 'kernel32::WinExec(t "taskkill /F /IM LaserCerc.exe", i 0) i .r0'
  Sleep 1200
  Delete "$DESKTOP\LaserCerc.lnk"
  RMDir /r "$SMPROGRAMS\LaserCerc"
  DeleteRegKey HKCU "Software\Classes\LaserCerc.Proiect"
  DeleteRegKey HKCU "Software\Classes\Applications\LaserCerc.exe"
  ReadRegStr $0 HKCU "Software\Classes\.lcp" ""
  StrCmp $0 "LaserCerc.Proiect" 0 +2
    DeleteRegKey HKCU "Software\Classes\.lcp"
  DeleteRegValue HKCU "Software\Classes\.svg\OpenWithProgids" "LaserCerc.Proiect"
  DeleteRegValue HKCU "Software\Classes\.dxf\OpenWithProgids" "LaserCerc.Proiect"
  DeleteRegValue HKCU "Software\Classes\.gcode\OpenWithProgids" "LaserCerc.Proiect"
  DeleteRegValue HKCU "Software\Classes\.nc\OpenWithProgids" "LaserCerc.Proiect"
  DeleteRegKey HKCU "${UNKEY}"
  RMDir /r "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
