; BalanceTVProvider v1.3.2 (by GSV) — автономный дистрибутив (Inno Setup)
#ifndef SrcRoot
  #define SrcRoot "Y:\assets\ntvplus-standalone-stage"
#endif
#ifndef OutDir
  #define OutDir "Y:\assets\ntvplus-standalone-dist"
#endif
[Setup]
AppId={{A7C4E9D2-5B31-4F18-9A6C-2D8E7B1F4C90}
AppName=BalanceTVProvider
AppVersion=1.3.2
AppVerName=BalanceTVProvider 1.3.2 (by GSV)
AppPublisher=GSV · https://github.com/grigor-sv
DefaultDirName={autopf}\BalanceTVProvider
DefaultGroupName=BalanceTVProvider
DisableProgramGroupPage=yes
OutputDir={#OutDir}
OutputBaseFilename=BalanceTVProvider-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=admin
SetupLogging=yes
InfoBeforeFile={#SrcRoot}\installer\SETUP-INFO.txt
UninstallDisplayName=BalanceTVProvider
SetupIconFile={#SrcRoot}\public\portal.ico
UninstallDisplayIcon={app}\public\portal.ico
[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"
[Messages]
WizardInfoBefore=Перед установкой
InfoBeforeLabel=Прочитайте сведения о продукте «BalanceTVProvider», затем нажмите «Далее».
[Code]
var
  PortPage: TInputQueryWizardPage;

procedure InitializeWizard;
begin
  PortPage := CreateInputQueryPage(wpWelcome, 'Порт портала', 'На каком порту открывать BalanceTVProvider?', 'Укажите свободный TCP-порт для портала. По умолчанию 3100. Порт будет открыт в брандмауэре Windows, а ярлык и запуск после установки откроют выбранный адрес.');
  PortPage.Add('Порт портала:', False);
  PortPage.Values[0] := '3100';
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  p: Integer;
begin
  Result := True;
  if CurPageID = PortPage.ID then
  begin
    p := StrToIntDef(Trim(PortPage.Values[0]), 0);
    if (p < 1) or (p > 65535) then
    begin
      MsgBox('Введите порт от 1 до 65535.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

function GetPortalPort(Param: String): String;
var
  p: Integer;
  cmd: String;
begin
  cmd := Trim(ExpandConstant('{param:PORT|}'));
  if cmd <> '' then
    p := StrToIntDef(cmd, 0)
  else
    p := StrToIntDef(Trim(PortPage.Values[0]), 3100);
  if (p < 1) or (p > 65535) then p := 3100;
  Result := IntToStr(p);
end;

function GetPortalUrl(Param: String): String;
begin
  Result := 'http://127.0.0.1:' + GetPortalPort('') + '/ntvplus/';
end;
[Files]
Source: "{#SrcRoot}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "data\*,logs\*,*.log,ADMIN-CREDENTIALS.txt"
[Icons]
; Ярлык запуска портала: в папке Пуск, отдельной кнопкой в списке «Все приложения» и на рабочем столе
Name: "{group}\BalanceTVProvider"; Filename: "{code:GetPortalUrl}"; IconFilename: "{app}\public\portal.ico"; WorkingDir: "{app}"; Comment: "Открыть BalanceTVProvider"
Name: "{autoprograms}\BalanceTVProvider"; Filename: "{code:GetPortalUrl}"; IconFilename: "{app}\public\portal.ico"; WorkingDir: "{app}"; Comment: "Открыть BalanceTVProvider"
Name: "{commondesktop}\BalanceTVProvider"; Filename: "{code:GetPortalUrl}"; IconFilename: "{app}\public\portal.ico"; WorkingDir: "{app}"; Comment: "Открыть BalanceTVProvider"
Name: "{group}\Логин и пароль BalanceTVProvider"; Filename: "{app}\ADMIN-CREDENTIALS.txt"; Comment: "Учётная запись администратора портала"
[Run]
; Bat-файл запускается напрямую: Inno сам оборачивает cmd /c с корректными кавычками (проверено на 6.2.2)
Filename: "{app}\installer\post-install.cmd"; Parameters: """{app}"" ""{code:GetPortalPort}"""; StatusMsg: "Настройка службы и учётной записи..."; Flags: runhidden waituntilterminated
; Сразу показываем файл с логином и паролем администратора (в нём же — памятка удалить файл и как сменить пароль)
Filename: "{app}\ADMIN-CREDENTIALS.txt"; Description: "Открыть учётные данные администратора"; Flags: shellexec nowait skipifsilent
; Сразу после успешной установки и проверки /healthz открываем портал в браузере
Filename: "{code:GetPortalUrl}"; Description: "Открыть BalanceTVProvider в браузере"; Flags: shellexec nowait skipifsilent
[UninstallRun]
Filename: "sc.exe"; Parameters: "stop BalanceTVProvider"; RunOnceId: "StopSvc"; Flags: runhidden waituntilterminated
Filename: "sc.exe"; Parameters: "delete BalanceTVProvider"; RunOnceId: "DelSvc"; Flags: runhidden waituntilterminated
Filename: "netsh.exe"; Parameters: "advfirewall firewall delete rule name=""BalanceTVProvider HTTP"""; RunOnceId: "DelFwRule"; Flags: runhidden waituntilterminated
