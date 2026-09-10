@echo off
robocopy C:\Users\7CIN\Desktop\Winkget-Express-Interns-Work\frontend\WinkgetExpress\my-app C:\wxm /E /MT:16 /XD C:\Users\7CIN\Desktop\Winkget-Express-Interns-Work\frontend\WinkgetExpress\my-app\android /XF hs_err_pid*.log replay_pid*.log /NFL /NDL /NJH /NP /R:2 /W:2
exit /b %ERRORLEVEL%
