@echo off
python -B "%~dp0production.py"
if errorlevel 1 (
 echo Bei fehlenden Paketen bitte die Hinweise in README.md beachten.
 pause
)
