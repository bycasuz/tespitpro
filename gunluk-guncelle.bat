@echo off
rem Google puan/yorumlarini tazeleyip siteyi yeniden yayinlar.
cd /d "%~dp0"
git pull --rebase --autostash > gunluk.log 2>&1
node uret.js >> gunluk.log 2>&1 || exit /b 1
git add docs icerik.json lastmod.json >> gunluk.log 2>&1
git diff --cached --quiet && exit /b 0
git commit -m "Google verisi guncelleme" >> gunluk.log 2>&1
git push >> gunluk.log 2>&1 || exit /b 1
rem Bugun degisen sayfalari Bing ve Yandex'e bildirir
node indexnow.js --bekle >> gunluk.log 2>&1
