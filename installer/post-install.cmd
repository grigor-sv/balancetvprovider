@echo off
setlocal EnableExtensions
set "APP=%~1"
if not defined APP exit /b 2
set "PORT_ARG=%~2"
if not defined PORT_ARG set "PORT_ARG=3100"
set "NODE=%APP%\runtime\node\node.exe"
set "NS=%APP%\runtime\nssm\nssm.exe"
cd /d "%APP%"
echo [1/5] Init .env and admin account...
"%NODE%" "%APP%\installer\init-standalone.js" "%APP%" "%PORT_ARG%"
if errorlevel 1 (echo ERROR init-standalone & exit /b 1)
echo [2/5] Firewall rules (HTTP %PORT_ARG%)...
netsh advfirewall firewall delete rule name="BalanceTVProvider HTTP" >nul 2>&1
netsh advfirewall firewall add rule name="BalanceTVProvider HTTP" dir=in action=allow protocol=TCP localport=%PORT_ARG% profile=any >nul 2>&1
echo [3/5] Install Windows service...
sc.exe stop BalanceTVProvider >nul 2>&1
if exist "%NS%" (
  "%NS%" remove BalanceTVProvider confirm >nul 2>&1
  "%NS%" install BalanceTVProvider "%NODE%" >nul
  if errorlevel 1 (echo ERROR nssm install & exit /b 1)
  REM nssm 2.24 loses quotes on args with spaces - pass AppParameters pre-quoted (""..."" -> nssm gets "C:\Program Files\...\server.js")
  "%NS%" set BalanceTVProvider AppParameters """%APP%\server.js""" >nul
  "%NS%" set BalanceTVProvider AppDirectory "%APP%" >nul
  "%NS%" set BalanceTVProvider AppStdout "%APP%\logs\service-console.log" >nul
  "%NS%" set BalanceTVProvider AppStderr "%APP%\logs\service-console.log" >nul
  "%NS%" set BalanceTVProvider AppStdoutCreationDisposition 4 >nul
  "%NS%" set BalanceTVProvider AppRotateFiles 1 >nul
  "%NS%" set BalanceTVProvider AppRotateBytes 2000000 >nul
  "%NS%" set BalanceTVProvider Start SERVICE_AUTO_START >nul
  "%NS%" set BalanceTVProvider AppExit Default Restart >nul
  "%NS%" set BalanceTVProvider AppRestartDelay 3000 >nul
  "%NS%" set BalanceTVProvider DisplayName "NTV-PLUS Portal" >nul
) else (
  sc.exe delete BalanceTVProvider >nul 2>&1
  sc.exe create BalanceTVProvider binPath= "\"%NODE%\" \"%APP%\server.js\"" start= auto DisplayName= "NTV-Plus Portal" >nul
  if errorlevel 1 (echo ERROR sc create & exit /b 1)
)
sc.exe description BalanceTVProvider "NTV-PLUS Portal - standalone contracts accounting" >nul 2>&1
echo [4/5] Start service...
sc.exe start BalanceTVProvider >nul 2>&1
echo [5/5] Wait for portal ready (up to 90s)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "for($i=0;$i -lt 90;$i++){ try { $r=Invoke-WebRequest -UseBasicParsing ('http://127.0.0.1:%PORT_ARG%/healthz') -TimeoutSec 2; if($r.StatusCode -eq 200){ exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 (
  echo ERROR: BalanceTVProvider did not answer http://127.0.0.1:%PORT_ARG%/healthz
  echo Check: sc query BalanceTVProvider, logs\service.log, logs\service-console.log
  exit /b 1
)
echo Done. Admin login and password: %APP%\ADMIN-CREDENTIALS.txt
echo Portal: http://127.0.0.1:%PORT_ARG%/ntvplus/
exit /b 0
