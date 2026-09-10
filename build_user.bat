@echo off
cd /d C:\wxa\android
call gradlew.bat assembleRelease -x lint --no-daemon > %TEMP%\user-build1.log 2>&1
echo EXIT=%ERRORLEVEL% >> %TEMP%\user-build1.log
exit /b %ERRORLEVEL%
