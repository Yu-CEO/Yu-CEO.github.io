/*
 * officer_quotes_en.test.js：英訳のデータ（js/officer_quotes_en.js・paint_names_en.js）が、日本語のデータと順番・件数でそろっているかのテスト
 * 仕様 requirements_trust.md の AC-24。ずれると、同じ日に日本語版と英語版で違う発言・名前が出るため。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { OFFICER_QUOTES } = require("../js/officer_data.js");
const { OFFICER_QUOTES_EN } = require("../js/officer_quotes_en.js");
const { PAINT_SCENES, PAINT_PALETTES } = require("../js/paint_data.js");
const { PAINT_SCENE_NAMES_EN, PAINT_PALETTE_NAMES_EN } = require("../js/paint_names_en.js");

test("AC-24：発言の英訳は、件数・順番・date・face が日本語と同じで、英文が空でない", function () {
  assert.strictEqual(OFFICER_QUOTES_EN.length, OFFICER_QUOTES.length);
  OFFICER_QUOTES.forEach(function (japanese, index) {
    const english = OFFICER_QUOTES_EN[index];
    assert.strictEqual(english.date, japanese.date, index + "件目の date");
    assert.strictEqual(english.face, japanese.face, index + "件目の face");
    ["name", "role", "text"].forEach(function (key) {
      assert.ok(typeof english[key] === "string" && english[key].trim() !== "", index + "件目の " + key);
    });
  });
});

test("AC-24：英語の発言・名前に日本語の文字が残っていない", function () {
  OFFICER_QUOTES_EN.forEach(function (quote) {
    assert.ok(!/[　-鿿＀-￯]/.test(quote.name + quote.role + quote.text), quote.name);
  });
});

test("AC-24：絵と色の英語の名前は、件数が日本語のデータ（PAINT_SCENES・PAINT_PALETTES）と同じ", function () {
  assert.strictEqual(PAINT_SCENE_NAMES_EN.length, PAINT_SCENES.length);
  assert.strictEqual(PAINT_PALETTE_NAMES_EN.length, PAINT_PALETTES.length);
  PAINT_SCENE_NAMES_EN.concat(PAINT_PALETTE_NAMES_EN).forEach(function (name) {
    assert.ok(name.trim() !== "" && !/[^\x20-\x7e]/.test(name), name);
  });
});
