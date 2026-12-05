/*
 * last_updated_view.test.js：「最終更新」の出し分け（js/last_updated_view.js）のテスト
 * 仕様 requirements_trust.md の AC-2（最新の日付と一致）、AC-3・AC-22（読めない・0件なら行ごと出ない。undefined・NaN が残らない）。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { createFakeElement, installFakeDocument } = require("./helpers/fake_dom.js");
const { buildLastUpdatedText, showLastUpdated } = require("../js/last_updated_view.js");
const { PAINT_TEXT_JA } = require("../js/paint_text_ja.js");
const { PAINT_TEXT_EN } = require("../js/paint_text_en.js");

test("AC-2：日本語は「最終更新：M月D日」、英語は「Last updated: Dec 3, 2026」の形", function () {
  assert.strictEqual(buildLastUpdatedText("2026-12-03", PAINT_TEXT_JA), "最終更新：12月3日");
  assert.strictEqual(buildLastUpdatedText("2026-12-03", PAINT_TEXT_EN), "Last updated: Dec 3, 2026");
});

test("AC-3・AC-22：日付が読めない（null・形が違う・実在しない日）ときは空で、undefined・NaN が出ない", function () {
  [null, undefined, "", "abc", "2026-13-40", 20261203].forEach(function (value) {
    [PAINT_TEXT_JA, PAINT_TEXT_EN].forEach(function (text) {
      assert.strictEqual(buildLastUpdatedText(value, text), "");
    });
  });
});

test("AC-3・AC-22：読めたら部品に出し、読めないときは行ごと隠して、空の文字を残さない", function () {
  const label = createFakeElement("span");
  label.hidden = true;
  installFakeDocument({ "last-updated": label });
  assert.strictEqual(showLastUpdated("2026-12-03", PAINT_TEXT_JA), true);
  assert.strictEqual(label.hidden, false);
  assert.strictEqual(label.textContent, "最終更新：12月3日");
  assert.strictEqual(showLastUpdated(null, PAINT_TEXT_JA), false);
  assert.strictEqual(label.hidden, true);
  assert.strictEqual(label.textContent, "");
});

test("部品が置かれていないページでは何もせず、エラーにならない", function () {
  installFakeDocument({});
  assert.strictEqual(showLastUpdated("2026-12-03", PAINT_TEXT_JA), false);
});
