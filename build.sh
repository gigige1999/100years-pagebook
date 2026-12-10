#!/bin/sh
# 打包发布目录：只带运行所需文件，避免把 README / 脚本.md / _ref_papercraft 一起上传。
set -eu
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist
cp index.html dist/
cp -R src lib vendor dist/
echo "dist ready: $(find dist -type f | wc -l | tr -d " ") files, $(du -sh dist | cut -f1)"
