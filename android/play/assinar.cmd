@echo off
setlocal
cd /d "%~dp0"
if not exist "VitaControl-unsigned.aab" goto missing
set "BIN="
if defined JAVA_HOME set "BIN=%JAVA_HOME%\bin\"
if exist "%ProgramFiles%\Android\Android Studio\jbr\bin\jarsigner.exe" set "BIN=%ProgramFiles%\Android\Android Studio\jbr\bin\"
"%BIN%jarsigner.exe" -help >nul 2>&1
if errorlevel 1 goto java
set "KEYDIR=%USERPROFILE%\.vitacontrol-upload"
if not exist "%KEYDIR%" mkdir "%KEYDIR%"
if errorlevel 1 goto failure
set "KEY=%KEYDIR%\vitacontrol.p12"
if exist "%KEY%" goto sign
echo Primeira assinatura. Para um app ja cadastrado, use a chave de upload original.
echo A chave de upload ficara em "%KEY%". Guarde uma copia segura e a senha.
choice /C SN /N /M "Criar nova chave de upload neste computador? [S/N] "
if errorlevel 2 exit /b 1
if not errorlevel 1 exit /b 1
"%BIN%keytool.exe" -genkeypair -keystore "%KEY%" -storetype PKCS12 -alias vitacontrol -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=VitaControl Upload"
if errorlevel 1 goto failure
:sign
if exist "VitaControl-Play.aab" goto exists
"%BIN%jarsigner.exe" -keystore "%KEY%" -storetype PKCS12 -signedjar "VitaControl-Play.aab" "VitaControl-unsigned.aab" vitacontrol
if errorlevel 1 goto failure
"%BIN%jarsigner.exe" -verify "VitaControl-Play.aab"
if errorlevel 1 goto failure
echo Envie somente VitaControl-Play.aab ao Google Play Console. Nunca envie o arquivo p12.
pause
exit /b 0
:missing
echo Extraia VitaControl-unsigned.aab na mesma pasta deste arquivo.
goto failure
:java
echo Instale o JDK 17 ou superior, ou o Android Studio.
goto failure
:exists
echo Mova VitaControl-Play.aab para outra pasta antes de assinar uma nova versao.
:failure
echo Assinatura interrompida. Nao envie um pacote sem confirmar a assinatura.
pause
exit /b 1
