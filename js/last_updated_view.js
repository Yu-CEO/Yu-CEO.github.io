/*
 * last_updated_view.js：「最終更新：M月D日」（英語版は「Last updated: Dec 5, 2026」）を、最新の日記の日付から出す
 * 主な関数：buildLastUpdatedText（文を作る。画面に触れない）、showLastUpdated（部品に入れる。日付が読めないときは行ごと隠す）
 * 使うもの：diary_day.js（日付の確認）。言語ごとの文は paint_text_ja.js・paint_text_en.js の lastUpdated。
 * main.js（日本語版。日付は diary_latest_panel.js が渡す）・main_en.js（英語版）から使われる。tests/last_updated_view.test.js でテストする。
 */

// Node.js（テスト）では、ほかのファイルの関数を require で読み込んで、ブラウザと同じ名前で使えるようにする
if (typeof module !== "undefined" && module.exports) {
  globalThis.isDiaryDate = require("./diary_day.js").isDiaryDate;
}

const LAST_UPDATED_ID = "last-updated"; // index.html・en/index.html に置く部品の id

/**
 * 最新の日記の日付から、「最終更新」の文を作る。
 * @param {*} latestDate 最新の日記の日付（"YYYY-MM-DD"）。読めないときは null などを渡す
 * @param {{ lastUpdated: function(object): string }} text 言語ごとの文の表
 * @returns {string} 文。日付が使えないときは ""
 * @example buildLastUpdatedText("2026-12-03", PAINT_TEXT_JA) // "最終更新：12月3日"
 */
function buildLastUpdatedText(latestDate, text) {
  if (!isDiaryDate(latestDate)) {
    return "";
  }
  const parts = latestDate.split("-").map(Number);
  return text.lastUpdated({ year: parts[0], month: parts[1], day: parts[2] });
}

/**
 * 「最終更新」を部品に入れる。日付が使えないとき・部品がないときは、空の札を残さず隠す。
 * @param {*} latestDate 最新の日記の日付
 * @param {object} text 言語ごとの文の表
 * @returns {boolean} 出せたら true
 * @example showLastUpdated("2026-12-03", PAINT_TEXT_JA)
 */
function showLastUpdated(latestDate, text) {
  const label = document.getElementById(LAST_UPDATED_ID);
  if (label === null) {
    return false;
  }
  const sentence = buildLastUpdatedText(latestDate, text);
  label.textContent = sentence;
  label.hidden = sentence === "";
  return sentence !== "";
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { buildLastUpdatedText, showLastUpdated };
}
