@echo off
setlocal
pushd "%~dp0" || exit /b 1
echo Care Conversations - First launch downloads several GB. Keep this window open.
set "d=models\runtime-win"
if not exist "%d%" mkdir "%d%"
if not exist "%d%" goto fail
if exist "%d%\uv.exe" goto ready
curl.exe -fL --retry 3 "https://files.pythonhosted.org/packages/af/14/0f07d0b2e561548b4e3006208480a5fce8cdaae5247d85efbfb56e8e596b/uv-0.9.5-py3-none-win_amd64.whl" -o "%d%\uv.zip" || goto fail
powershell.exe -NoProfile -NonInteractive -Command "if (([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes('models/runtime-win/uv.zip'))).Replace('-','')) -ne '48a12390421f91af8a8993cf15c38297c0bb121936046286e287975b2fbf1789') {exit 1}" || goto fail
tar.exe -xf "%d%\uv.zip" -C "%d%" --strip-components 2 uv-0.9.5.data/scripts/uv.exe || goto fail
:ready
set "UV_HTTP_TIMEOUT=300"
set "UV_PYTHON_INSTALL_DIR=%CD%\models\python"
set "PYTHONUTF8=1"
echo Preparing Python and voice libraries...
"%d%\uv.exe" run --no-config --isolated --managed-python --python 3.12 --with-requirements launcher\x86_64-pc-windows-msvc.txt python -u launch.py
if errorlevel 1 goto fail
popd
exit /b 0
:fail
echo Setup stopped. Check the message above and your connection, then reopen this file.
pause
popd
exit /b 1
