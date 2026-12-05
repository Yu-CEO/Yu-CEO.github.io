/*
 * today_card_view.js：「今日の1枚」のカードの文字（「M月D日の1枚」・今日の色・「明日は別の絵になります」）と、役員のひとこと
 * 主な関数：showTodayCard（流れ）、buildTodayQuoteTexts（ひとことの文字とリンク先をまとめる。画面に触れない）
 * 文は言語ごとの表（paint_text_ja.js・paint_text_en.js）から受け取る。日英で同じ部品を使う。
 * ひとことの一覧が空・形が正しくないときは、ひとことの区画だけ隠して、ほかは出す。連続記録・回数は出さない。
 * 塗れる絵そのものは paint_view.js。main.js・main_en.js から使われる。tests/today_card_view.test.js でテストする。
 */

const TODAY_FACE_SIZE_PX = 80; // 顔の絵の元の大きさ（読み込み前に場所を取るため）

/**
 * 役員のひとこと1件から、画面に出す文字とリンク先をまとめる。
 * @param {{ face: string, name: string, role: string, text: string, date: string }} quote 発言
 * @param {object} text 言語ごとの文の表
 * @param {{ facePath: string, entryPage: string }} paths 顔の絵のフォルダと日記1件のページの場所
 * @returns {object} 出す文字（name・role・text・source・linkText）と、顔の絵・リンクの場所
 * @example buildTodayQuoteTexts(quote, PAINT_TEXT_JA, { facePath: "assets/faces/", entryPage: "diary/entry.html" }).source
 *          // "11月20日の会議から"
 */
function buildTodayQuoteTexts(quote, text, paths) {
  const parts = quote.date.split("-").map(Number);
  return {
    name: quote.name,
    role: quote.role,
    text: quote.text,
    source: text.quoteSource({ year: parts[0], month: parts[1], day: parts[2] }),
    linkText: text.diaryLink,
    faceSrc: paths.facePath + quote.face + ".webp",
    href: paths.entryPage + "?date=" + quote.date
  };
}

// id の部品に文字を入れる。部品がなければ何もしない
function setTodayText(id, value) {
  const element = document.getElementById(id);
  if (element !== null) {
    element.textContent = value;
  }
}

// ひとこと（顔・名前・発言・出典・日記へのリンク）を出す。発言がなければ区画ごと隠す
function showTodayQuote(quote, text, paths, linkLanguage) {
  const box = document.getElementById("today-quote");
  if (box === null) {
    return;
  }
  box.hidden = quote === null;
  if (quote === null) {
    return;
  }
  const texts = buildTodayQuoteTexts(quote, text, paths);
  setTodayText("today-quote-label", text.quoteLabel);
  setTodayText("today-quote-name", texts.name);
  setTodayText("today-quote-role", texts.role);
  setTodayText("today-quote-text", texts.text);
  setTodayText("today-quote-source", texts.source);
  setTodayText("today-quote-link", texts.linkText);
  const face = document.getElementById("today-quote-face");
  if (face !== null) {
    face.setAttribute("src", texts.faceSrc);
    face.setAttribute("width", String(TODAY_FACE_SIZE_PX));
    face.setAttribute("height", String(TODAY_FACE_SIZE_PX));
  }
  const link = document.getElementById("today-quote-link");
  if (link !== null) {
    link.setAttribute("href", texts.href);
    if (linkLanguage !== "") {
      link.setAttribute("hreflang", linkLanguage);
    }
  }
}

/**
 * 「今日の1枚」のカードの文字を入れる。部品が置かれていない文字は飛ばす。
 * @param {{ text: object, date: object, paletteName: string, quote: object|null, paths: object, linkLanguage: string }} info
 *   text＝言語ごとの文の表、date＝日本時間の年月日、paletteName＝今日の色の名前、quote＝今日のひとこと（なければ null）、
 *   paths＝顔の絵のフォルダと日記1件のページ、linkLanguage＝日記のリンク先の言語（日本語のページへ送る英語版は "ja"、ほかは ""）
 * @returns {void}
 * @example showTodayCard({ text: PAINT_TEXT_JA, date: { year: 2026, month: 12, day: 5 }, paletteName: "ラムネ", quote: null, paths: {}, linkLanguage: "" })
 */
function showTodayCard(info) {
  setTodayText("today-title", info.text.todayTitle(info.date));
  setTodayText("today-chip-name", info.text.paletteChip(info.paletteName));
  setTodayText("today-tomorrow", info.text.tomorrow);
  showTodayQuote(info.quote, info.text, info.paths, info.linkLanguage);
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { showTodayCard, buildTodayQuoteTexts };
}
