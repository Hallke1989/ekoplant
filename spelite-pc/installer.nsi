Unicode true
Target amd64-unicode
!include "MUI2.nsh"
!define APP "Misas gonka"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MisasGonka"
Name "${APP}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\MisasGonka"
InstallDirRegKey HKCU "Software\MisasGonka" "Dir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ManifestDPIAware true
VIProductVersion "4.0.0.0"
VIAddVersionKey /LANG=1062 "ProductName" "${APP}"
VIAddVersionKey /LANG=1062 "FileDescription" "${APP} — uzstādīšana"
VIAddVersionKey /LANG=1062 "FileVersion" "4.0"
VIAddVersionKey /LANG=1062 "LegalCopyright" ""
!define MUI_ICON "assets\app.ico"
!define MUI_UNICON "assets\app.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${ART}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\MisasGonka.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Latvian"
Section
  ; vecā versija "Trakie Tramplīni": noņem programmu, bet rekordus atstāj (spēle tos pārņem)
  ReadRegStr $0 HKCU "Software\TrakieTramplini" "Dir"
  StrCmp $0 "" nav_vecas
  Delete "$0\TrakieTramplini.exe"
  Delete "$0\Fonta licence.txt"
  Delete "$0\Biblioteku licences.txt"
  Delete "$0\Atinstalet.exe"
  RMDir "$0"
  Delete "$DESKTOP\Trakie Tramplīni.lnk"
  Delete "$SMPROGRAMS\Trakie Tramplīni.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TrakieTramplini"
  DeleteRegKey HKCU "Software\TrakieTramplini"
nav_vecas:
  SetOutPath "$INSTDIR"
  File "${EXE}"
  File "/oname=Fonta licence.txt" "assets\font-LICENSE.txt"
  File "/oname=Biblioteku licences.txt" "assets\LICENCES.txt"
  WriteUninstaller "$INSTDIR\Atinstalet.exe"
  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\MisasGonka.exe"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\MisasGonka.exe"
  WriteRegStr HKCU "Software\MisasGonka" "Dir" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "4.0"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\MisasGonka.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Atinstalet.exe"'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" 9000
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  Delete "$INSTDIR\MisasGonka.exe"
  Delete "$INSTDIR\Fonta licence.txt"
  Delete "$INSTDIR\Biblioteku licences.txt"
  Delete "$INSTDIR\Atinstalet.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegKey HKCU "Software\MisasGonka"
SectionEnd
