@echo off
rem Laufendes Tokenwear (gestartet mit start-windows.cmd) hoeflich beenden. Nur ASCII in dieser Datei.
rem Der Web-Server endet sauber. Anderer Port: stopp-windows.cmd --port 4401
setlocal
cd /d "%~dp0"
node werkzeuge\stopp.mjs %*
