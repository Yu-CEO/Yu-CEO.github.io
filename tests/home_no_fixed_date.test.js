/*
 * home_no_fixed_date.test.js：入口（index.html）と英語版（en/index.html）に、手書きの日付が無いことのテスト
 * 仕様 requirements_trust.md の AC-9。古くなる日付を書かず、日付は計算かデータから出す。
 * <meta> の値と HTML のコメントは対象外（共有カードの文・URL・作業の記録は固定でよいため）。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const PORTAL_FOLDER = path.join(__dirname, "..");
const PAGES = ["index.html", "dougu.html", "en/index.html"];
// 手書きしてはいけない言葉（年の数字と「時点」）
const FIXED_DATE_WORDS = ["2026", "時点"];

/**
 * HTML から、コメントと <meta> を取り除く。
 * @param {string} html HTML の文字
 * @returns {string} 取り除いた HTML
 */
function withoutCommentsAndMeta(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "").replace(/<meta[^>]*>/g, "");
}

test("AC-9：index.html・en/index.html に「2026」「時点」を含む手書きの日付が無い（meta とコメントを除く）", function () {
  PAGES.forEach(function (page) {
    // リンク先の住所（href）の中の年は、画面に出ないので対象外
    const html = withoutCommentsAndMeta(fs.readFileSync(path.join(PORTAL_FOLDER, page), "utf8")).replace(/href="[^"]*"/g, "");
    FIXED_DATE_WORDS.forEach(function (word) {
      const found = html.split("\n").filter(function (line) {
        return line.includes(word);
      });
      assert.deepStrictEqual(found, [], page + " に手書きの日付があります（" + word + "）");
    });
  });
});

test("AC-9：日本語版に「売上は、まだ0です」の文が無い", function () {
  const html = fs.readFileSync(path.join(PORTAL_FOLDER, "dougu.html"), "utf8");
  assert.ok(!html.includes("売上は、まだ0"));
});
