/*
 * today_card_view.test.js：「今日の1枚」のカードの文字（js/today_card_view.js・paint_text_ja.js・paint_text_en.js）と、大ボタンの動き（js/today_jump.js）のテスト
 * 仕様 requirements_trust.md の AC-4（大ボタンで移る）、AC-13（見出し・明日の文・出典の日付・日記へのリンク）、
 * AC-14（連続記録などの言葉が無い）、AC-17（同じ日は同じ発言の英訳）。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { createFakeElement, installFakeDocument } = require("./helpers/fake_dom.js");
const { showTodayCard, buildTodayQuoteTexts } = require("../js/today_card_view.js");
const { bindTodayJump } = require("../js/today_jump.js");
const { PAINT_TEXT_JA } = require("../js/paint_text_ja.js");
const { PAINT_TEXT_EN } = require("../js/paint_text_en.js");
const { OFFICER_QUOTES } = require("../js/officer_data.js");
const { OFFICER_QUOTES_EN } = require("../js/officer_quotes_en.js");
const { pickDailyToday } = require("../js/daily_today.js");

const CARD_IDS = ["today-title", "today-chip-name", "today-tomorrow", "today-quote", "today-quote-label", "today-quote-face",
  "today-quote-name", "today-quote-role", "today-quote-text", "today-quote-source", "today-quote-link"];
const DATE = { year: 2026, month: 12, day: 5 };

// カードの部品（にせ）を全部そろえて、にせの document に置く
function setUpCard() {
  const parts = {};
  CARD_IDS.forEach(function (id) {
    parts[id] = createFakeElement("span");
  });
  installFakeDocument(parts);
  return parts;
}

test("AC-13：日本語は「12月5日の1枚」「明日は別の絵になります」、ひとことは「M月D日の会議から」と、その日の日記へのリンク", function () {
  const parts = setUpCard();
  showTodayCard({ text: PAINT_TEXT_JA, date: DATE, paletteName: "ラムネ", quote: OFFICER_QUOTES[5],
    paths: { facePath: "assets/faces/", entryPage: "diary/entry.html" }, linkLanguage: "" });
  assert.strictEqual(parts["today-title"].textContent, "12月5日の1枚");
  assert.strictEqual(parts["today-chip-name"].textContent, "今日の色：ラムネ");
  assert.strictEqual(parts["today-tomorrow"].textContent, "明日は別の絵になります");
  assert.strictEqual(parts["today-quote"].hidden, false);
  assert.strictEqual(parts["today-quote-source"].textContent, "11月20日の会議から");
  assert.strictEqual(parts["today-quote-link"].getAttribute("href"), "diary/entry.html?date=2026-11-20");
  assert.strictEqual(parts["today-quote-face"].getAttribute("src"), "assets/faces/cfo.webp");
});

test("AC-16・AC-17：英語は「Today's picture — Dec 5」「A new picture tomorrow.」、同じ日に同じ役員・同じ出典の日付の英訳が出る", function () {
  const parts = setUpCard();
  const time = Date.UTC(2026, 11, 5, 3, 0);
  const pick = pickDailyToday(time, 3, 5, OFFICER_QUOTES);
  showTodayCard({ text: PAINT_TEXT_EN, date: pick.date, paletteName: "Ramune Soda", quote: OFFICER_QUOTES_EN[pick.quoteIndex],
    paths: { facePath: "../assets/faces/", entryPage: "../diary/entry.html" }, linkLanguage: "ja" });
  assert.strictEqual(parts["today-title"].textContent, "Today's picture — Dec 5");
  assert.strictEqual(parts["today-tomorrow"].textContent, "A new picture tomorrow.");
  const japanese = OFFICER_QUOTES[pick.quoteIndex];
  assert.strictEqual(parts["today-quote-link"].getAttribute("href"), "../diary/entry.html?date=" + japanese.date);
  assert.strictEqual(parts["today-quote-link"].getAttribute("hreflang"), "ja");
  assert.ok(parts["today-quote-link"].textContent.includes("(Japanese)"));
  assert.ok(parts["today-quote-face"].getAttribute("src").endsWith("/" + japanese.face + ".webp"));
});

test("AC-13：ひとこと1件の文字は、出典の日付・リンク先・顔の絵の場所をまとめる", function () {
  const texts = buildTodayQuoteTexts(OFFICER_QUOTES[0], PAINT_TEXT_JA, { facePath: "assets/faces/", entryPage: "diary/entry.html" });
  assert.strictEqual(texts.source, "11月28日の会議から");
  assert.strictEqual(texts.href, "diary/entry.html?date=2026-11-28");
  assert.strictEqual(texts.faceSrc, "assets/faces/aoi.webp");
});

test("AC-11：ひとこと（quote）が null のときは、ひとこと区画だけ隠し、見出しなどは出す", function () {
  const parts = setUpCard();
  showTodayCard({ text: PAINT_TEXT_JA, date: DATE, paletteName: "ラムネ", quote: null, paths: {}, linkLanguage: "" });
  assert.strictEqual(parts["today-quote"].hidden, true);
  assert.strictEqual(parts["today-title"].textContent, "12月5日の1枚");
});

test("AC-14：カードの文に「連続記録」「〜日連続」「今日の会議」「LIVE」などの言葉が無い（日英とも）", function () {
  const banned = /連続|回目の訪問|今日の会議|いま\b|LIVE|streak|today's meeting|live/i;
  [PAINT_TEXT_JA, PAINT_TEXT_EN].forEach(function (text) {
    const sentences = [text.hintStart("x"), text.hintMid(3), text.hintDone(12), text.autoButton, text.againButton, text.todayTitle(DATE),
      text.paletteChip("x"), text.tomorrow, text.quoteLabel, text.quoteSource(DATE), text.diaryLink, text.lastUpdated(DATE)];
    sentences.forEach(function (sentence) {
      assert.ok(!banned.test(sentence), sentence);
    });
  });
});

test("AC-4：大ボタンを押すと、今日の1枚へ移ってフォーカスを渡し、枠の印を1.5秒だけつける（通信はしない）", function (context) {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const button = createFakeElement("a");
  const card = createFakeElement("div");
  const calls = { scrolled: false, focused: false, prevented: false, classes: [] };
  let clickHandler = null;
  button.addEventListener = function (type, handler) { clickHandler = handler; };
  card.scrollIntoView = function () { calls.scrolled = true; };
  card.focus = function () { calls.focused = true; };
  card.classList = { add: function (name) { calls.classes.push("+" + name); }, remove: function (name) { calls.classes.push("-" + name); } };
  installFakeDocument({ "go-today": button, today: card });
  assert.strictEqual(bindTodayJump("go-today", "today"), true);
  clickHandler({ preventDefault: function () { calls.prevented = true; } });
  assert.deepStrictEqual([calls.scrolled, calls.focused, calls.prevented], [true, true, true]);
  assert.deepStrictEqual(calls.classes, ["+flash"]);
  context.mock.timers.tick(1500);
  assert.deepStrictEqual(calls.classes, ["+flash", "-flash"]);
});

test("大ボタンか カードが無いページでは何もせず、エラーにならない", function () {
  installFakeDocument({});
  assert.strictEqual(bindTodayJump("go-today", "today"), false);
});
