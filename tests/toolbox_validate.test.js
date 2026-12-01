/*
 * toolbox_validate.test.js：js/toolbox_validate.js（道具箱のデータと ASP_LIST の検査）の自動テスト
 * 紹介リンクのタグは、テスト用のダミー（実在しない a8mat・a_id）を使う。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { validateToolbox, validateAspList } = require("../js/toolbox_validate.js");

// テスト用のASPの一覧（本番の ASP_LIST と同じ形）
const TEST_ASP_LIST = [
  { id: "a8", name: "A8.net", linkHosts: ["px.a8.net"], beaconHosts: ["www18.a8.net"] },
  { id: "moshimo", name: "もしもアフィリエイト", linkHosts: ["af.moshimo.com"], beaconHosts: ["i.moshimo.com"] }
];
// 正しい道具（公式リンク）の見本
const GOOD_OFFICIAL = { genre: "ai", name: "VS Code", note: "このサイトは、AIと一緒にVS Codeで作っています", linkType: "official", url: "https://code.visualstudio.com/" };
// 正しい道具（A8.net の紹介リンク・計測用画像つきのタグ）の見本。URLはテスト用のダミー
const A8_TAG = '<a href="https://px.a8.net/svt/ejp?a8mat=TEST" rel="nofollow">テスト口座</a><img border="0" width="1" height="1" src="https://www18.a8.net/0.gif?a8mat=TEST" alt="">';
const GOOD_A8 = {
  genre: "money", name: "テスト口座", note: "テスト用に使っています", linkType: "affiliate", asp: "a8", tag: A8_TAG
};

/**
 * 見本の道具の写しに、一部の項目を上書きした道具を作る。
 * @param {object} base 見本
 * @param {object} changes 上書きする項目
 * @returns {object} 新しい道具
 */
function withChanges(base, changes) {
  return Object.assign({}, base, changes);
}

/**
 * 正しい道具の間に、正しくない道具を1件はさんで検査し、その1件だけが止まることを確かめる。
 * @param {object} badItem 正しくない道具
 */
function assertOnlyThisIsExcluded(badItem) {
  const result = validateToolbox([GOOD_OFFICIAL, badItem, GOOD_A8], TEST_ASP_LIST);
  assert.strictEqual(result.validItems.length, 2, JSON.stringify(badItem) + " が表示されてしまいます");
  assert.strictEqual(result.problemReports.length, 1);
  assert.strictEqual(result.problemReports[0].position, 2);
  assert.ok(result.problemReports[0].problems.length > 0);
}

test("AC-12：正しくない道具はその1件だけ表示されず、何件目かと理由（日本語）が返る", function () {
  const noName = withChanges(GOOD_OFFICIAL, {});
  delete noName.name;
  const badItems = [
    noName,
    withChanges(GOOD_OFFICIAL, { genre: "stock" }),
    withChanges(GOOD_OFFICIAL, { linkType: "ad" }),
    withChanges(GOOD_OFFICIAL, { url: "javascript:alert(1)" }),
    withChanges(GOOD_A8, { tag: A8_TAG.replace("https://px.a8.net", "http://px.a8.net") }),
    withChanges(GOOD_A8, { tag: "" }),
    withChanges(GOOD_A8, { tag: undefined }),
    withChanges(GOOD_A8, { tag: "<script>alert(1)</script>" }),
    withChanges(GOOD_A8, { url: "https://px.a8.net/svt/ejp?a8mat=TEST" }),
    withChanges(GOOD_A8, { beaconUrl: "https://www18.a8.net/0.gif?a8mat=TEST" }),
    withChanges(GOOD_OFFICIAL, { tag: A8_TAG }),
    withChanges(GOOD_A8, { asp: undefined }),
    withChanges(GOOD_A8, { asp: "xyz" }),
    withChanges(GOOD_A8, { tag: A8_TAG.replace("px.a8.net", "af.moshimo.com") }),
    withChanges(GOOD_A8, { tag: A8_TAG.replace("px.a8.net", "example.com") }),
    withChanges(GOOD_OFFICIAL, { note: "あ".repeat(81) }),
    withChanges(GOOD_OFFICIAL, { urll: "https://example.com/" }),
    withChanges(GOOD_OFFICIAL, { note: "必ず儲かると思って使っています" }),
    withChanges(GOOD_OFFICIAL, { note: "おすすめの道具です" })
  ];
  badItems.forEach(assertOnlyThisIsExcluded);
});

test("AC-12：理由の文は日本語で、どの項目かがわかる", function () {
  const result = validateToolbox([withChanges(GOOD_OFFICIAL, { urll: "x" })], TEST_ASP_LIST);
  assert.ok(result.problemReports[0].problems[0].includes("urll"));
  const banned = validateToolbox([withChanges(GOOD_OFFICIAL, { note: "おすすめです" })], TEST_ASP_LIST);
  assert.ok(banned.problemReports[0].problems.join("").includes("おすすめ"));
});

test("AC-12：name・note・label の文字数の上限（40・80・20文字）ちょうどは通り、1文字超えると止まる", function () {
  const atLimit = withChanges(GOOD_OFFICIAL, { name: "あ".repeat(40), note: "い".repeat(80), label: "う".repeat(20) });
  assert.strictEqual(validateToolbox([atLimit], TEST_ASP_LIST).validItems.length, 1);
  const overLabel = withChanges(GOOD_OFFICIAL, { label: "う".repeat(21) });
  assert.strictEqual(validateToolbox([overLabel], TEST_ASP_LIST).validItems.length, 0);
});

test("AC-13：リンクなしなのに url がある道具は、リンクなしとして表示され、注意が返る", function () {
  const item = { genre: "life", name: "テスト", note: "使っています", linkType: "none", url: "https://example.com/" };
  const result = validateToolbox([item], TEST_ASP_LIST);
  assert.strictEqual(result.validItems.length, 1);
  assert.strictEqual(result.validItems[0].url, undefined);
  assert.strictEqual(result.noticeReports.length, 1);
  assert.strictEqual(result.noticeReports[0].position, 1);
  // 元のデータは書き換えない
  assert.strictEqual(item.url, "https://example.com/");
});

test("AC-27：紹介リンクのタグに計測用画像がなくてもよい。画像があっても ASP の計測用ホスト以外なら、その道具は止まる", function () {
  const linkOnly = withChanges(GOOD_A8, { tag: '<a href="https://px.a8.net/svt/ejp?a8mat=TEST" rel="nofollow">テスト口座</a>' });
  assert.strictEqual(validateToolbox([linkOnly], TEST_ASP_LIST).validItems.length, 1);
  const badImage = withChanges(GOOD_A8, { tag: A8_TAG.replace("www18.a8.net", "example.com") });
  assert.strictEqual(validateToolbox([badImage], TEST_ASP_LIST).validItems.length, 0);
});

test("タグ貼り直し待ち：tag が空の紹介リンクは表示せず、貼る場所と手順（日本語）が返る。元のURLから推測してタグを作らない", function () {
  const result = validateToolbox([withChanges(GOOD_A8, { tag: "" })], TEST_ASP_LIST);
  assert.strictEqual(result.validItems.length, 0);
  assert.ok(result.problemReports[0].problems.join("").includes("タグ"));
});

test("AC-26：もしもアフィリエイトの紹介リンクも通る。3つ目のASPを足すと、その id が使える", function () {
  const moshimo = withChanges(GOOD_A8, { asp: "moshimo", tag: '<a href="//af.moshimo.com/af/c/click?a_id=TEST" rel="nofollow" referrerpolicy="strict-origin-when-cross-origin" attributionsrc>本</a><img src="//i.moshimo.com/af/i/impression?a_id=TEST" width="1" height="1" style="border:none;" loading="lazy" alt="">' });
  assert.strictEqual(validateToolbox([moshimo], TEST_ASP_LIST).validItems.length, 1);
  const third = { id: "test3", name: "テストASP", linkHosts: ["link.test-asp.example"], beaconHosts: ["img.test-asp.example"] };
  const item = withChanges(GOOD_A8, { asp: "test3", tag: '<a href="https://link.test-asp.example/x">名</a><img src="https://img.test-asp.example/y" width="1" height="1" alt="">' });
  assert.strictEqual(validateToolbox([item], TEST_ASP_LIST).validItems.length, 0);
  assert.strictEqual(validateToolbox([item], TEST_ASP_LIST.concat([third])).validItems.length, 1);
});

test("ASP_LIST の検査：id の重複・ホストの一覧が空・名前がないASPは、ないものとして扱う", function () {
  const result = validateAspList([
    TEST_ASP_LIST[0],
    { id: "a8", name: "重複", linkHosts: ["x.example"], beaconHosts: ["y.example"] },
    { id: "empty", name: "空", linkHosts: [], beaconHosts: ["y.example"] },
    { id: "noname", linkHosts: ["x.example"], beaconHosts: ["y.example"] }
  ]);
  assert.strictEqual(result.validAsps.length, 1);
  assert.deepStrictEqual(result.problemReports.map(function (report) { return report.position; }), [2, 3, 4]);
  // ないものとして扱ったASPの紹介リンクは表示しない
  const emptyAspItem = withChanges(GOOD_A8, { asp: "empty", tag: '<a href="https://x.example/">名</a>' });
  assert.strictEqual(validateToolbox([emptyAspItem], [{ id: "empty", name: "空", linkHosts: [], beaconHosts: [] }]).validItems.length, 0);
});

test("データ全体が配列でないときは、何も表示せず理由を返す（エラーで止まらない）", function () {
  const result = validateToolbox("こわれたデータ", TEST_ASP_LIST);
  assert.strictEqual(result.validItems.length, 0);
  assert.strictEqual(result.problemReports[0].position, 0);
  assert.strictEqual(validateToolbox([GOOD_OFFICIAL], null).validItems.length, 1);
});
