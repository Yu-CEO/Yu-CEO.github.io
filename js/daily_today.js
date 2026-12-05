/*
 * daily_today.js：「今日の1枚」の決め方（日本時間の日付から、絵・色・役員の発言の番号を返す）。画面には触れない
 * 主な関数：getJapanDayIndex（2026-11-14 からの日数）、getJapanDateParts（日本時間の年月日）、pickDailyToday（絵・色・発言の番号）
 * 乱数も端末の保存場所も使わない。同じ日なら、誰がいつ開いても・日本語版でも英語版でも同じ結果になる。
 * main.js・main_en.js から使われる。tests/daily_today.test.js でテストする。
 */

// Node.js（テスト）では、ほかのファイルの関数を require で読み込んで、ブラウザと同じ名前で使えるようにする
if (typeof module !== "undefined" && module.exports) {
  globalThis.isDiaryDate = require("./diary_day.js").isDiaryDate;
}

const TODAY_MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000; // 1日の長さ（ミリ秒）
const TODAY_JAPAN_OFFSET_MS = 9 * 60 * 60 * 1000;       // 日本時間は世界の基準の時刻より9時間進んでいる（夏時間はない）
// 0日目の日本時間 0:00（2026-11-14。diary_day.js の「1日目」と同じ起点）を、世界の基準の時刻の数で表したもの
const TODAY_START_MS = Date.UTC(2026, 10, 14) - TODAY_JAPAN_OFFSET_MS; // 月は0から数えるので、10＝11月

// 負の数でも 0 以上 count 未満にする（起点より前の日付でもエラーにしないため）
function positiveModulo(value, count) {
  return ((value % count) + count) % count;
}

/**
 * 日本時間で、2026-11-14 から何日たったかを返す（その日が 0）。
 * @param {number} timeMs 1970年からのミリ秒（Date.now() の値）
 * @returns {number} 日の番号
 * @example getJapanDayIndex(Date.UTC(2026, 11, 5, 3, 0)) // 21（日本時間 2026-12-05 12:00）
 */
function getJapanDayIndex(timeMs) {
  return Math.floor((timeMs - TODAY_START_MS) / TODAY_MILLISECONDS_PER_DAY);
}

/**
 * 日本時間の年・月・日を返す（端末の時間帯に関係なく日本の日付）。
 * @param {number} timeMs 1970年からのミリ秒
 * @returns {{ year: number, month: number, day: number }} 年月日
 * @example getJapanDateParts(Date.UTC(2026, 11, 5, 16, 0)) // { year: 2026, month: 12, day: 6 }
 */
function getJapanDateParts(timeMs) {
  const shifted = new Date(timeMs + TODAY_JAPAN_OFFSET_MS);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() };
}

// 発言として出せる形か（名前・発言の文字があり、出典の日付が実在する）
function isUsableQuote(quote) {
  if (quote === null || typeof quote !== "object") {
    return false;
  }
  const hasName = typeof quote.name === "string" && quote.name !== "";
  const hasText = typeof quote.text === "string" && quote.text !== "";
  return hasName && hasText && isDiaryDate(quote.date);
}

/**
 * 今日の発言の番号を、元の一覧の中の位置で返す。使えない件は飛ばし、使える件が無ければ null。
 * @param {number} dayIndex 日の番号
 * @param {Array} quotes 発言の一覧
 * @returns {number|null} 一覧の中の位置
 */
function pickQuoteIndex(dayIndex, quotes) {
  if (!Array.isArray(quotes)) {
    return null;
  }
  const usableIndexes = [];
  quotes.forEach(function (quote, index) {
    if (isUsableQuote(quote)) {
      usableIndexes.push(index);
    }
  });
  if (usableIndexes.length === 0) {
    return null;
  }
  return usableIndexes[positiveModulo(dayIndex, usableIndexes.length)];
}

/**
 * 今日の絵・色・発言の番号を決める。
 * @param {number} timeMs 1970年からのミリ秒
 * @param {number} sceneCount 絵の数
 * @param {number} paletteCount 色の組の数
 * @param {Array} quotes 役員の発言の一覧
 * @returns {{ dayIndex: number, sceneIndex: number, paletteIndex: number, quoteIndex: number|null, date: object }} 結果
 * @example pickDailyToday(Date.UTC(2026, 10, 13, 15, 0), 3, 5, []).dayIndex // 0
 */
function pickDailyToday(timeMs, sceneCount, paletteCount, quotes) {
  const dayIndex = getJapanDayIndex(timeMs);
  return {
    dayIndex: dayIndex,
    sceneIndex: positiveModulo(dayIndex, sceneCount),
    paletteIndex: positiveModulo(dayIndex, paletteCount),
    quoteIndex: pickQuoteIndex(dayIndex, quotes),
    date: getJapanDateParts(timeMs)
  };
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { getJapanDayIndex, getJapanDateParts, pickDailyToday };
}
