/*
 * toolbox_link.test.js：js/toolbox_link.js（リンクの種類ごとの出し方）の自動テスト
 * 紹介リンク・計測用画像のURLは、テスト用のダミーを使う。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { planToolboxLink } = require("../js/toolbox_link.js");

const AFFILIATE_TAG = '<a href="https://px.a8.net/svt/ejp?a8mat=TEST" rel="nofollow">テスト口座</a><img border="0" width="1" height="1" src="https://www18.a8.net/0.gif?a8mat=TEST" alt="">';
const AFFILIATE_ITEM = {
  genre: "money", name: "テスト口座", note: "テスト用に使っています", linkType: "affiliate", asp: "a8", tag: AFFILIATE_TAG
};
const OFFICIAL_ITEM = { genre: "ai", name: "VS Code", note: "このサイトは、AIと一緒にVS Codeで作っています", linkType: "official", url: "https://code.visualstudio.com/" };
const NONE_ITEM = { genre: "life", name: "テスト", note: "使っています", linkType: "none" };

test("AC-6：紹介リンクはPRの印とASPのタグ（そのまま）を出し、公式のボタン・rel・target は作らない", function () {
  const plan = planToolboxLink(AFFILIATE_ITEM);
  assert.strictEqual(plan.showLink, false);
  assert.strictEqual(plan.showPr, true);
  assert.strictEqual(plan.tag, AFFILIATE_TAG);
  assert.strictEqual(plan.rel, "");
  assert.strictEqual(plan.target, "");
});

test("AC-8：公式リンクは rel が noopener だけで sponsored を含まず、PRの印・タグなし", function () {
  const plan = planToolboxLink(OFFICIAL_ITEM);
  assert.strictEqual(plan.showLink, true);
  assert.strictEqual(plan.target, "_blank");
  assert.strictEqual(plan.rel, "noopener");
  assert.ok(!plan.rel.includes("sponsored"));
  assert.strictEqual(plan.showPr, false);
  assert.strictEqual(plan.tag, "");
});

test("AC-9：リンクなしはボタン・PRの印・タグを出さない", function () {
  const plan = planToolboxLink(NONE_ITEM);
  assert.strictEqual(plan.showLink, false);
  assert.strictEqual(plan.showPr, false);
  assert.strictEqual(plan.tag, "");
});

test("AC-11：公式のボタンの文言は label があればそれ、なければ「公式サイト」", function () {
  assert.strictEqual(planToolboxLink(OFFICIAL_ITEM).label, "公式サイト");
  assert.strictEqual(planToolboxLink(Object.assign({}, OFFICIAL_ITEM, { label: "サイトを見る" })).label, "サイトを見る");
});

test("AC-26：もしもアフィリエイトの紹介リンクも、A8.net と同じ出し方になる", function () {
  const moshimoTag = '<a href="//af.moshimo.com/af/c/click?a_id=TEST" rel="nofollow">本</a>';
  const moshimo = Object.assign({}, AFFILIATE_ITEM, { asp: "moshimo", tag: moshimoTag });
  const plan = planToolboxLink(moshimo);
  assert.strictEqual(plan.showPr, true);
  assert.strictEqual(plan.tag, moshimoTag);
});
