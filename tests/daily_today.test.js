/*
 * daily_today.test.js：「今日の1枚」の決め方（js/daily_today.js）のテスト
 * 仕様 requirements_trust.md の AC-10（日本時間の日の番号・0時の切り替え）、AC-11（15日で組が全部違う・発言なしでも止まらない）。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { getJapanDayIndex, getJapanDateParts, pickDailyToday } = require("../js/daily_today.js");
const { PAINT_SCENES, PAINT_PALETTES } = require("../js/paint_data.js");
const { OFFICER_QUOTES } = require("../js/officer_data.js");

const JAPAN_OFFSET_HOURS = 9; // 日本時間は世界の基準の時刻より9時間進む
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// 日本時間の年月日・時分を、世界の基準の時刻の数（ミリ秒）にして渡す（端末の時間帯に左右されないテストにするため）
function japanTime(year, month, day, hour, minute) {
  return Date.UTC(year, month - 1, day, hour - JAPAN_OFFSET_HOURS, minute);
}

test("AC-10：日本時間 2026-11-14 0:00 は 0、2026-12-05 12:00 は 21", function () {
  assert.strictEqual(getJapanDayIndex(japanTime(2026, 11, 14, 0, 0)), 0);
  assert.strictEqual(getJapanDayIndex(japanTime(2026, 12, 5, 12, 0)), 21);
});

test("AC-10：日本時間の 23:59 と 翌日 0:00 では番号が1つ違い、日付も日本時間で返る", function () {
  const before = japanTime(2026, 12, 5, 23, 59);
  const after = japanTime(2026, 12, 6, 0, 0);
  assert.strictEqual(getJapanDayIndex(after) - getJapanDayIndex(before), 1);
  assert.deepStrictEqual(getJapanDateParts(before), { year: 2026, month: 12, day: 5 });
  assert.deepStrictEqual(getJapanDateParts(after), { year: 2026, month: 12, day: 6 });
});

test("AC-10：端末の時間帯が UTC でも、日本時間の0時（UTC の15時）で切り替わる", function () {
  const justBefore = Date.UTC(2026, 11, 5, 14, 59, 59); // 日本時間 12-05 23:59:59
  const justAfter = Date.UTC(2026, 11, 5, 15, 0, 0);    // 日本時間 12-06 0:00:00
  assert.strictEqual(getJapanDayIndex(justAfter) - getJapanDayIndex(justBefore), 1);
});

test("AC-11：連続する15日で絵と色の組がすべて違い、前の日と同じ絵・同じ色の日がない", function () {
  const seen = new Set();
  let previous = null;
  for (let offset = 0; offset < 15; offset++) {
    const pick = pickDailyToday(japanTime(2026, 12, 5, 12, 0) + offset * ONE_DAY_MS, PAINT_SCENES.length, PAINT_PALETTES.length, OFFICER_QUOTES);
    seen.add(pick.sceneIndex + "-" + pick.paletteIndex);
    if (previous !== null) {
      assert.notStrictEqual(pick.sceneIndex, previous.sceneIndex);
      assert.notStrictEqual(pick.paletteIndex, previous.paletteIndex);
    }
    previous = pick;
  }
  assert.strictEqual(seen.size, 15);
});

test("AC-12：同じ日なら何度計算しても同じ結果で、次の日は絵と発言が変わる", function () {
  const morning = pickDailyToday(japanTime(2026, 12, 5, 6, 0), 3, 5, OFFICER_QUOTES);
  const night = pickDailyToday(japanTime(2026, 12, 5, 22, 0), 3, 5, OFFICER_QUOTES);
  const next = pickDailyToday(japanTime(2026, 12, 6, 6, 0), 3, 5, OFFICER_QUOTES);
  assert.deepStrictEqual(morning, night);
  assert.notStrictEqual(next.sceneIndex, morning.sceneIndex);
  assert.notStrictEqual(next.quoteIndex, morning.quoteIndex);
});

test("AC-11：発言の一覧が空・形の正しくない件だけのときは null を返し、エラーにならない", function () {
  const time = japanTime(2026, 12, 5, 12, 0);
  assert.strictEqual(pickDailyToday(time, 3, 5, []).quoteIndex, null);
  assert.strictEqual(pickDailyToday(time, 3, 5, undefined).quoteIndex, null);
  assert.strictEqual(pickDailyToday(time, 3, 5, [null, { name: "", text: "あ", date: "2026-11-20" }, { name: "CFO", text: "あ", date: "abc" }]).quoteIndex, null);
  // 絵と色は、発言がなくても決まる
  assert.strictEqual(pickDailyToday(time, 3, 5, []).sceneIndex, 21 % 3);
});

test("AC-11：形の正しくない件は飛ばし、正しい件の中から選んで、元の一覧の位置を返す", function () {
  const quotes = [{ name: "", text: "x", date: "2026-11-20" }, { name: "CFO", text: "あ", date: "2026-11-20" }];
  assert.strictEqual(pickDailyToday(japanTime(2026, 12, 5, 12, 0), 3, 5, quotes).quoteIndex, 1);
});

test("日本時間の起点より前の日付でも、番号は 0 以上で、エラーにならない", function () {
  const pick = pickDailyToday(japanTime(2026, 11, 10, 12, 0), 3, 5, OFFICER_QUOTES);
  assert.ok(pick.dayIndex < 0);
  assert.ok(pick.sceneIndex >= 0 && pick.paletteIndex >= 0 && pick.quoteIndex >= 0);
});
