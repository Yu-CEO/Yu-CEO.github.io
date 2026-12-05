/*
 * paint_text_ja.js：日本語版の、絵の案内の文・「今日の1枚」の見出しや出典の文・「最終更新」の文（言語ごとの文の表）
 * 文を作る関数は、画面に触れない。英語版は paint_text_en.js に同じ形（同じキー）で持つ。
 * paint_view.js・today_card_view.js・last_updated_view.js に渡される。main.js から使われる。tests/today_card_view.test.js・tests/last_updated_view.test.js でテストする。
 */

const PAINT_TEXT_JA = {
  hintStart: function (paletteName) { return "指でさわると色がつく（今日は" + paletteName + "）"; },
  hintMid: function (left) { return "いいね。あと" + left + "か所"; },
  hintDone: function (total) { return total + "か所ぜんぶ塗れました"; },
  autoButton: "おまかせで塗る",
  againButton: "もう一度",
  artLabel: function (sceneName) { return "塗り絵の絵「" + sceneName + "」"; },
  todayTitle: function (date) { return date.month + "月" + date.day + "日の1枚"; },
  paletteChip: function (paletteName) { return "今日の色：" + paletteName; },
  tomorrow: "明日は別の絵になります",
  quoteLabel: "AI役員のひとこと",
  quoteSource: function (date) { return date.month + "月" + date.day + "日の会議から"; },
  diaryLink: "この日の日記を読む ›",
  lastUpdated: function (date) { return "最終更新：" + date.month + "月" + date.day + "日"; }
};

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { PAINT_TEXT_JA };
}
