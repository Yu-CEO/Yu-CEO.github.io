/*
 * css_scan.js：HIG の決まり（requirements_hig.md）のテストが共通で使う、CSS・HTML を文字として読む道具
 * 主な関数：readAllCss（css/ の全ファイル）、stripComments（コメントを除く）、findDeclarations（「名前:値」を全部取り出す）、PAGE_FILES（対象の5ページ）
 * tests/hig_*.test.js から使われる。テストではないので、このファイルは node --test の対象にならない（名前が .test.js ではない）。
 */
const fs = require("node:fs");
const path = require("node:path");

const PORTAL_FOLDER = path.join(__dirname, "..", "..");
const CSS_FOLDER = path.join(PORTAL_FOLDER, "css");
// 対象の5ページ（requirements_hig.md の5章）。nurie/ は対象外
const PAGE_FILES = ["index.html", "dougu.html", "yu.html", "en/index.html", "diary/index.html", "diary/entry.html", "contact.html"];

/**
 * css/ の全ファイルの名前と中身（コメントを除いたもの）を返す。
 * @returns {{ fileName: string, code: string }[]} 各ファイル
 */
function readAllCss() {
  return fs.readdirSync(CSS_FOLDER)
    .filter(function (fileName) {
      return fileName.endsWith(".css");
    })
    .map(function (fileName) {
      const raw = fs.readFileSync(path.join(CSS_FOLDER, fileName), "utf8");
      return { fileName: fileName, code: stripComments(raw) };
    });
}

/**
 * CSS のコメントを取り除く。
 * @param {string} text 元の文字
 * @returns {string} コメントを除いた文字
 */
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * 「名前:値」の宣言を、名前が合うものだけ全部取り出す。
 * @param {string} code コメントを除いた CSS
 * @param {RegExp} namePattern 名前の形（例：/^font-size$|^--fs-/）
 * @returns {{ name: string, value: string }[]} 見つかった宣言
 */
function findDeclarations(code, namePattern) {
  const found = [];
  const pattern = /([a-zA-Z-]+)\s*:\s*([^;{}]+)(?=[;}])/g;
  let match = pattern.exec(code);
  while (match !== null) {
    if (namePattern.test(match[1])) {
      found.push({ name: match[1], value: match[2].trim() });
    }
    match = pattern.exec(code);
  }
  return found;
}

/**
 * ページ（HTML）の中身を読む。
 * @param {string} pageFile PAGE_FILES の1つ
 * @returns {string} HTML の文字
 */
function readPage(pageFile) {
  return fs.readFileSync(path.join(PORTAL_FOLDER, pageFile), "utf8");
}

module.exports = { PORTAL_FOLDER, CSS_FOLDER, PAGE_FILES, readAllCss, stripComments, findDeclarations, readPage };
