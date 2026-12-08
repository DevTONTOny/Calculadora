@echo off
chcp 65001 >nul
echo.
echo  ==========================================
echo   YY Gambling ^& Associates
echo   BetBurger Money Manager
echo  ==========================================
echo.
echo  Iniciando servidor en http://localhost:8000
echo  Presiona Ctrl+C para detener
echo.

cd /d "%~dp0backend"
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
pause
