@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js نصب نیست. ابتدا نسخه LTS را از https://nodejs.org نصب کن.
  pause
  exit /b 1
)
if not exist node_modules (
  echo در حال نصب وابستگی‌های پروژه...
  call npm install
  if errorlevel 1 (
    echo نصب وابستگی‌ها ناموفق بود. اتصال اینترنت را بررسی کن.
    pause
    exit /b 1
  )
)
echo در حال اجرای IE Factory Challenge...
call npm run dev
pause
