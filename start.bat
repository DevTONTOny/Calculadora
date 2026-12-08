@echo off
chcp 65001 >nul
title YY Industries - BetBurger Manager

echo.
echo  ================================================
echo    YY Industries ^& Associates
echo    BetBurger Money Manager
echo  ================================================
echo.

:: 1. Verificar / levantar PostgreSQL
echo  [1/3] Verificando PostgreSQL...

sc query postgresql-x64-14 | find "RUNNING" >nul 2>&1
if %ERRORLEVEL%==0 (
    echo         PostgreSQL 14 ya esta corriendo.
    goto :pg_ok
)

sc query postgresql-x64-18 | find "RUNNING" >nul 2>&1
if %ERRORLEVEL%==0 (
    echo         PostgreSQL 18 ya esta corriendo.
    goto :pg_ok
)

echo         PostgreSQL no esta corriendo. Intentando iniciar PG14...
net start postgresql-x64-14 >nul 2>&1
if %ERRORLEVEL%==0 (
    echo         PostgreSQL 14 iniciado correctamente.
    goto :pg_ok
)

echo         Intentando iniciar PG18...
net start postgresql-x64-18 >nul 2>&1
if %ERRORLEVEL%==0 (
    echo         PostgreSQL 18 iniciado correctamente.
    goto :pg_ok
)

echo.
echo  [!] No se pudo iniciar PostgreSQL automaticamente.
echo      Inicialo manualmente desde Servicios de Windows
echo      y vuelve a ejecutar este archivo.
echo.
pause
exit /b 1

:pg_ok

:: 2. Abrir navegador despues de 3 segundos
echo  [2/3] Abriendo http://localhost:8000 en el navegador...
start /b cmd /c "timeout /t 3 /nobreak >nul 2>&1 && start http://localhost:8000"

:: 3. Arrancar servidor uvicorn
echo  [3/3] Iniciando servidor FastAPI...
echo.
echo  Servidor en:  http://localhost:8000
echo  Logs en vivo abajo. Presiona Ctrl+C para detener.
echo.

cd /d "%~dp0backend"
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload

echo.
echo  Servidor detenido.
pause