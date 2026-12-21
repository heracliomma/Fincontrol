[Setup]
AppId={{DA7220A7-C26A-4F34-877D-6047736C4267}
AppName=VitaControl
AppVersion=4.6.0
AppPublisher=VitaControl
AppPublisherURL=https://heracliomma.github.io/Fincontrol/
DefaultDirName={localappdata}\Programs\VitaControl
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\VitaControl.exe
SetupIconFile=vitacontrol.ico
OutputBaseFilename=VitaControl-Setup-4.6.0
OutputDir=dist
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
CloseApplications=yes
AppMutex=Local\VitaControlDesktop_01

[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "Criar atalho na área de trabalho"

[Files]
Source: "dist\VitaControl.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\VitaControl"; Filename: "{app}\VitaControl.exe"; AppUserModelID: "VitaControl.Desktop"
Name: "{autodesktop}\VitaControl"; Filename: "{app}\VitaControl.exe"; Tasks: desktopicon; AppUserModelID: "VitaControl.Desktop"

[Run]
Filename: "{app}\VitaControl.exe"; Description: "Abrir VitaControl"; Flags: nowait postinstall skipifsilent
