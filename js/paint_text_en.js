/*
 * paint_text_en.js：英語版の、絵の案内の文・「今日の1枚」の見出しや出典の文・「最終更新」の文（言語ごとの文の表）
 * paint_text_ja.js と同じキーを持つ。訳文は、日本語の意味を足さない・強めない。
 * main_en.js から使われる。tests/today_card_view.test.js・tests/last_updated_view.test.js・tests/en_page.test.js でテストする。
 */

const PAINT_MONTH_NAMES_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const PAINT_TEXT_EN = {
  hintStart: function (paletteName) { return "Tap a shape to add color (today: " + paletteName + ")"; },
  hintMid: function (left) { return "Nice. " + left + " to go"; },
  hintDone: function (total) { return "All " + total + " shapes colored"; },
  autoButton: "Color it for me",
  againButton: "Again",
  artLabel: function (sceneName) { return "Coloring picture: " + sceneName; },
  todayTitle: function (date) { return "Today's picture — " + PAINT_MONTH_NAMES_EN[date.month - 1] + " " + date.day; },
  paletteChip: function (paletteName) { return "Today's colors: " + paletteName; },
  tomorrow: "A new picture tomorrow.",
  quoteLabel: "A word from the AI officers",
  quoteSource: function (date) { return "From the meeting on " + PAINT_MONTH_NAMES_EN[date.month - 1] + " " + date.day; },
  diaryLink: "Read the diary (Japanese) ›",
  lastUpdated: function (date) { return "Last updated: " + PAINT_MONTH_NAMES_EN[date.month - 1] + " " + date.day + ", " + date.year; }
};

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { PAINT_TEXT_EN, PAINT_MONTH_NAMES_EN };
}
