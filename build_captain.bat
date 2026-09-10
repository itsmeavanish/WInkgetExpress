@echo off
cd /d C:\wxm\android
call gradlew.bat assembleRelease -x lint --no-daemon > %TEMP%\captain-build5.log 2>&1
echo EXIT=%ERRORLEVEL% >> %TEMP%\captain-build5.log
exit /b %ERRORLEVEL%
