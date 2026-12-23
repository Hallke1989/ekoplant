Unicode true
Target amd64-unicode
!include "MUI2.nsh"
!define APP "Trakie Tramplīni"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\TrakieTramplini"
Name "${APP}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\TrakieTramplini"
InstallDirRegKey HKCU "Software\TrakieTramplini" "Dir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ManifestDPIAware true
VIProductVersion "3.0.0.0"
VIAddVersionKey /LANG=1062 "ProductName" "${APP}"
VIAddVersionKey /LANG=1062 "FileDescription" "${APP} — uzstādīšana"
VIAddVersionKey /LANG=1062 "FileVersion" "3.0"
VIAddVersionKey /LANG=1062 "LegalCopyright" ""
!define MUI_ICON "assets\app.ico"
!define MUI_UNICON "assets\app.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${ART}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\TrakieTramplini.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Latvian"
Section
  SetOutPath "$INSTDIR"
  File "${EXE}"
  File "/oname=Fonta licence.txt" "assets\font-LICENSE.txt"
  File "/oname=Biblioteku licences.txt" "assets\LICENCES.txt"
  WriteUninstaller "$INSTDIR\Atinstalet.exe"
  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\TrakieTramplini.exe"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\TrakieTramplini.exe"
  WriteRegStr HKCU "Software\TrakieTramplini" "Dir" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "3.0"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\TrakieTramplini.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Atinstalet.exe"'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" 9000
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  Delete "$INSTDIR\TrakieTramplini.exe"
  Delete "$INSTDIR\Fonta licence.txt"
  Delete "$INSTDIR\Biblioteku licences.txt"
  Delete "$INSTDIR\Atinstalet.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegKey HKCU "Software\TrakieTramplini"
SectionEnd
