/*
 * build_redirect.js：前の住所（github.io）に置く「新しい住所へ送るだけのページ」を作る
 * 使い方：node tools/build_redirect.js _site _redirect
 * _site にあるページ（.html）と同じ場所に、同じ名前の転送ページを1つずつ書き出す。一覧に無い場所は 404.html が同じ場所へ送る。
 */
const fs = require("node:fs");
const path = require("node:path");

const NEW_SITE = "https://yu-ceo.pages.dev/";

/**
 * 転送ページの中身を作る。「?date=」などの続きも新しい住所へ渡す。
 * @param {string} place サイトの中の場所（例 "hitokoto/"。"" はトップ）
 * @returns {string} HTML
 * @example buildRedirectPage("hitokoto/")
 */
function buildRedirectPage(place) {
  const url = NEW_SITE + place;
  return `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>住所が変わりました｜Yu</title>
<link rel="canonical" href="${url}">
<script>location.replace("${NEW_SITE}" + location.pathname.replace(/^\\/+/, "") + location.search + location.hash);</script>
<noscript><meta http-equiv="refresh" content="0;url=${url}"></noscript>
</head><body><p>このページは引っ越しました。<a href="${url}">新しい住所を開く</a></p></body></html>
`;
}

/**
 * フォルダの中の .html の場所を全部並べる。
 * @param {string} folder 調べるフォルダ
 * @returns {string[]} "hitokoto/index.html" のような場所の一覧
 */
function listPages(folder) {
  return fs.readdirSync(folder, { recursive: true }).map(function (file) { return String(file).split(path.sep).join("/"); })
    .filter(function (file) { return file.endsWith(".html") && !/(^|\/)google[0-9a-f]+\.html$/.test(file); });
}

/**
 * 転送ページを全部書き出す。
 * @param {string} source 本物のサイトのフォルダ
 * @param {string} output 書き出すフォルダ
 * @returns {number} 書き出した数
 */
function writeRedirects(source, output) {
  const pages = listPages(source);
  pages.forEach(function (page) {
    const file = path.join(output, page);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const place = page === "404.html" ? "" : page.replace(/(^|\/)index\.html$/, "$1");
    fs.writeFileSync(file, buildRedirectPage(place), "utf8");
  });
  return pages.length;
}

if (require.main === module) console.log("転送ページ：" + writeRedirects(process.argv[2], process.argv[3]) + "枚");
module.exports = { buildRedirectPage, writeRedirects };
