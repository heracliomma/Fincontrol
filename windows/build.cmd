@echo off
setlocal
set "SDK=deps\Microsoft.Web.WebView2\build\native"
if not exist dist mkdir dist
rc /nologo /fo app.res app.rc || exit /b 1
set "FLAGS=/nologo /utf-8 /std:c++17 /MT /O2 /EHsc /W3 /guard:cf /I%SDK%\include"
set "LIBS=app.res %SDK%\x64\WebView2LoaderStatic.lib ole32.lib shell32.lib user32.lib gdi32.lib advapi32.lib shlwapi.lib version.lib oleaut32.lib uuid.lib"
set "LINKFLAGS=/link /SUBSYSTEM:WINDOWS /DYNAMICBASE /HIGHENTROPYVA /NXCOMPAT /guard:cf"
cl %FLAGS% app.cpp %LIBS% /Fe:dist\VitaControl.exe %LINKFLAGS% || exit /b 1
cl %FLAGS% /DVC_TEST app.cpp %LIBS% /Fe:check.exe %LINKFLAGS% || exit /b 1
