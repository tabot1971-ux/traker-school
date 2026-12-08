@echo off
chcp 65001 >nul
rem Открывает прототип в браузере по умолчанию.
rem Если браузер не открылся, откройте index.html вручную в Chrome/Edge/Firefox.
start "" "%~dp0index.html"
