#!/usr/bin/env bash
# 公開するファイルだけを1つのフォルダに集める。使い方：bash tools/build_site.sh _site
# Cloudflare Pages の設定：ビルドコマンド「bash tools/build_site.sh _site」／出力フォルダ「_site」
# tests/・ci/・tools/・docs/・README.md は入れない
set -euo pipefail
OUT="${1:?書き出すフォルダを指定してください}"
rm -rf "./$OUT"
mkdir "$OUT"
cp index.html dougu.html yu.html contact.html 404.html robots.txt ads.txt google*.html "$OUT/"
for dir in css js diary assets images nurie en lab hitokoto; do
  if [ -d "$dir" ]; then cp -r "$dir" "$OUT/"; fi
done
# sitemap.xml は日記の日付の一覧から作る
node tools/build_sitemap.js "$OUT"
# ページごとに CSS を1つ・JS を2つにまとめて軽くする
node tools/build_bundle.js "$OUT"
