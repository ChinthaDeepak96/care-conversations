#!/bin/bash
set -eu
trap 'echo "Setup stopped. Check your connection and the message above, then reopen this file."; read -r -p "Press Return to close." || true' ERR
cd "$(dirname "$0")"
echo "Care Conversations | First launch downloads several GB. Keep this window open."
case "$(uname -m)" in
 arm64)
 target=aarch64-apple-darwin
 url=https://files.pythonhosted.org/packages/b2/26/bd6438cf6d84a6b0b608bcbe9f353d8e424f8fe3b1b73a768984a76bf80b/uv-0.9.5-py3-none-macosx_11_0_arm64.whl
 hash=8603bb902e578463c50c3ddd4ee376ba4172ccdf4979787f8948747d1bb0e18b;;
 x86_64)
 target=x86_64-apple-darwin
 url=https://files.pythonhosted.org/packages/4e/6c/3508d67f80aac0ddb5806680a6735ff6cb5a14e9b697e5ae145b01050880/uv-0.9.5-py3-none-macosx_10_12_x86_64.whl
 hash=922cd784cce36bbdc7754b590d28c276698c85791c18cd4c6a7e917db4480440;;
 *) echo 'Unsupported Mac processor'; exit 1;;
esac
dir="models/runtime-$target"
mkdir -p "$dir"
if [ ! -x "$dir/uv" ]; then
 curl -fL --retry 3 "$url" -o "$dir/uv.zip"
 echo "$hash  $dir/uv.zip" | shasum -a 256 -c -
 unzip -jo "$dir/uv.zip" uv-0.9.5.data/scripts/uv -d "$dir"
 chmod +x "$dir/uv"
fi
export UV_HTTP_TIMEOUT=300
export UV_PYTHON_INSTALL_DIR="$PWD/models/python"
echo "Preparing Python and voice libraries..."
"$dir/uv" run --no-config --isolated --managed-python --python 3.12 --with-requirements "launcher/$target.txt" python -u launch.py
