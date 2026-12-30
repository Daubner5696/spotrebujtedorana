@echo off
cd /d "%~dp0"
start "" http://localhost:8123/tv
py server.py
pause
