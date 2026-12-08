/*
 * hig_external_mark.test.js：js/external_mark.js（新しいタブで開くリンクの「↗」と読み上げ用の文）のテスト
 * 仕様 requirements_hig.md の AC-HIG-18。日記の出口・道具の一覧・道具箱のリンクに印が付くことも確かめる。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { installFakeDocument, createFakeElement, findByClass, findAllByClass } = require("./helpers/fake_dom.js");
const { appendExternalMark, EXTERNAL_MARK_TEXT, EXTERNAL_HINT_JA } = require("../js/external_mark.js");
const { createExitBox } = require("../js/diary_exit_view.js");

test("AC-HIG-18：appendExternalMark はリンクの文字を変えず、後ろに「↗」（読み上げない）と読み上げ用の文（画面に出さない）を足す", function () {
  installFakeDocument({});
  const link = createFakeElement("a");
  link.textContent = "オープンチャット";
  appendExternalMark(link, EXTERNAL_HINT_JA);
  const mark = findByClass(link, "ext");
  const hint = findByClass(link, "screen-reader-only");
  assert.strictEqual(mark.textContent, EXTERNAL_MARK_TEXT);
  assert.strictEqual(mark.attributes["aria-hidden"], "true");
  assert.strictEqual(hint.textContent, "（新しいタブで開きます）");
  assert.ok(link.textContent.includes("↗"));
});

test("AC-HIG-18：読み上げ用の文が空のときは「↗」だけを足す（aria-label で伝えているリンク用）", function () {
  installFakeDocument({});
  const link = createFakeElement("a");
  appendExternalMark(link, "");
  assert.ok(findByClass(link, "ext"));
  assert.strictEqual(findByClass(link, "screen-reader-only"), undefined);
});

test("AC-HIG-12・AC-HIG-18：日記の出口は、主役のボタン（btn-main）が1つで、日記の一覧へは文字リンク。外へ出る2つのリンクに ↗ と読み上げ用の文がある", function () {
  installFakeDocument({});
  const box = createExitBox("./");
  assert.strictEqual(findAllByClass(box, "btn-main").length, 1);
  assert.strictEqual(findAllByClass(box, "btn-line").length, 0);
  const back = findByClass(box, "exit-back");
  assert.strictEqual(back.textContent, "日記の一覧へ ›");
  assert.strictEqual(back.href, "./");
  const openchat = findByClass(box, "btn-main");
  assert.ok(openchat.textContent.includes("↗") && openchat.textContent.includes("新しいタブで開きます"));
  const zenn = findByClass(findByClass(box, "d-zenn"), "text-link");
  assert.ok(zenn.textContent.includes("↗") && zenn.textContent.includes("新しいタブで開きます"));
});
