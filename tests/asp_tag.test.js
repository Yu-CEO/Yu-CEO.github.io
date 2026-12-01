/*
 * asp_tag.test.js：js/asp_tag.js・js/asp_tag_place.js（ASPのタグの検査と、中身を変えずに置くこと）の自動テスト
 * タグは、テスト用のダミー（実在しない a8mat・a_id）を使う。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { createFakeElement, installFakeDocument } = require("./helpers/fake_dom.js");
const { findAspTagProblems, parseAspTag } = require("../js/asp_tag.js");
const { hasAspTagImage, appendAspTag } = require("../js/asp_tag_place.js");
const { ASP_LIST } = require("../js/site_config.js");

const A8 = ASP_LIST.find(function (asp) { return asp.id === "a8"; });
const MOSHIMO = ASP_LIST.find(function (asp) { return asp.id === "moshimo"; });
// A8.net の文字リンク＋計測用画像の形（ダミーの値）
const A8_TAG = '<a href="https://px.a8.net/svt/ejp?a8mat=TEST+1&amp;x=2" rel="nofollow">テスト商品</a><img border="0" width="1" height="1" src="https://www18.a8.net/0.gif?a8mat=TEST" alt="">';
// もしもアフィリエイトの形（「//」始まりのURL・値のない属性・style つきの画像）
const MOSHIMO_TAG = '<a href="//af.moshimo.com/af/c/click?a_id=TEST&amp;p_id=1" rel="nofollow" referrerpolicy="strict-origin-when-cross-origin" attributionsrc>テストの本</a><img src="//i.moshimo.com/af/i/impression?a_id=TEST" width="1" height="1" style="border:none;" loading="lazy" alt="">';

test("正しい A8.net・もしものタグは、問題なしで通る", function () {
  assert.deepStrictEqual(findAspTagProblems(A8_TAG, A8), []);
  assert.deepStrictEqual(findAspTagProblems(MOSHIMO_TAG, MOSHIMO), []);
});

test("危ないタグは問題点が返る（script・iframe・on〜・javascript:・style・id・コメント・入れ子の a・閉じ忘れ）", function () {
  const badTags = [
    "<script>alert(1)</script>",
    '<a href="https://px.a8.net/x">a</a><iframe src="https://px.a8.net/"></iframe>',
    '<a href="https://px.a8.net/x" onclick="alert(1)">a</a>',
    '<a href="https://px.a8.net/x" ONCLICK="alert(1)">a</a>',
    '<a href="javascript:alert(1)">a</a>',
    '<a href="https://px.a8.net/x" id="x">a</a>',
    '<a href="https://px.a8.net/x" style="color:red">a</a>',
    '<img src="https://www18.a8.net/0.gif" style="position:fixed" width="1" height="1" alt="">',
    '<!-- x --><a href="https://px.a8.net/x">a</a>',
    '<a href="https://px.a8.net/x"><a href="https://px.a8.net/y">b</a></a>',
    '<a href="https://px.a8.net/x">閉じ忘れ',
    '<a href=https://px.a8.net/x>引用符なし</a>',
    '文字だけ<a href="https://px.a8.net/x">a</a>',
    '<a href="https://px.a8.net/x"><b>太字</b></a>',
    '<img src="https://www18.a8.net/0.gif" alt="">',
    "",
    "   ",
    '<a href="https://px.a8.net/x">' + "あ".repeat(3000) + "</a>"
  ];
  badTags.forEach(function (tag) {
    assert.ok(findAspTagProblems(tag, A8).length > 0, "通ってしまいました：" + tag.slice(0, 60));
  });
  assert.ok(findAspTagProblems(undefined, A8).length > 0);
  assert.ok(findAspTagProblems(123, A8).length > 0);
});

test("同じ属性を2回書いたタグは通らない（2つ目に javascript: や許可外のホストを隠す手口を止める）", function () {
  const badTags = [
    '<a href="https://px.a8.net/x" href="javascript:alert(1)">a</a>',
    '<a href="https://px.a8.net/x" href="https://example.com/">a</a>',
    '<a href="https://px.a8.net/x" rel="nofollow" rel="nofollow">a</a>',
    '<a href="https://px.a8.net/x">a</a><img src="https://www18.a8.net/0.gif" src="https://example.com/t.gif" width="1" height="1" alt="">'
  ];
  badTags.forEach(function (tag) {
    const problems = findAspTagProblems(tag, A8);
    assert.ok(problems.some(function (text) { return text.includes("2回"); }), "通ってしまいました：" + tag);
  });
});

test("rel に opener を含むタグ・参照元を弱める referrerpolicy のタグは通る形にならない（noopener・弱めない値は通る）", function () {
  const base = '<a href="https://px.a8.net/x" REPLACE>a</a>';
  ['rel="opener"', 'rel="nofollow opener"', 'referrerpolicy="unsafe-url"', 'referrerpolicy="origin-when-cross-origin-x"'].forEach(function (attribute) {
    assert.ok(findAspTagProblems(base.replace("REPLACE", attribute), A8).length > 0, attribute);
  });
  ['rel="noopener"', 'rel="nofollow noopener sponsored"', 'referrerpolicy="no-referrer"', 'referrerpolicy="strict-origin-when-cross-origin"', 'referrerpolicy="no-referrer-when-downgrade"'].forEach(function (attribute) {
    assert.deepStrictEqual(findAspTagProblems(base.replace("REPLACE", attribute), A8), [], attribute);
  });
});

test("URLのホストが ASP_LIST にないもの・http://・「@」でごまかしたものは通らない。画像は計測用のホストだけ", function () {
  const badTags = [
    '<a href="https://example.com/x">a</a>',
    '<a href="http://px.a8.net/x">a</a>',
    '<a href="https://px.a8.net@example.com/x">a</a>',
    '<a href="https://px.a8.net.example.com/x">a</a>',
    '<a href="https://af.moshimo.com/x">a</a>',
    '<a href="https://px.a8.net/x">a</a><img src="https://example.com/0.gif" width="1" height="1" alt="">',
    '<a href="https://px.a8.net/x">a</a><img src="https://px.a8.net/0.gif" width="1" height="1" alt="">'
  ];
  badTags.forEach(function (tag) {
    assert.ok(findAspTagProblems(tag, A8).length > 0, "通ってしまいました：" + tag);
  });
});

test("部品の数の上限（6個）を超えるタグは通らない", function () {
  const many = '<a href="https://px.a8.net/x">a</a>' + '<img src="https://www18.a8.net/0.gif" width="1" height="1" alt="">'.repeat(6);
  assert.ok(findAspTagProblems(many, A8).length > 0);
});

test("読み取り：&amp; などは元の文字に戻り、値のない属性は空の文字になる", function () {
  const link = parseAspTag(MOSHIMO_TAG).nodes[0];
  const attributes = {};
  link.attributes.forEach(function (attribute) { attributes[attribute.name] = attribute.value; });
  assert.strictEqual(attributes.href, "//af.moshimo.com/af/c/click?a_id=TEST&p_id=1");
  assert.strictEqual(attributes.attributionsrc, "");
});

test("置く：タグの属性・文字をそのまま部品にする。rel・target・class・id を足さない", function () {
  installFakeDocument({});
  const container = createFakeElement("div");
  const count = appendAspTag(container, A8_TAG);
  assert.strictEqual(count, 2);
  const link = container.children[0];
  assert.strictEqual(link.tagName, "a");
  assert.deepStrictEqual(link.attributes, { href: "https://px.a8.net/svt/ejp?a8mat=TEST+1&x=2", rel: "nofollow" });
  assert.strictEqual(link.textContent, "テスト商品");
  const image = container.children[1];
  assert.deepStrictEqual(image.attributes, { border: "0", width: "1", height: "1", src: "https://www18.a8.net/0.gif?a8mat=TEST", alt: "" });
});

test("置く：文字に <script> のような書き方があっても、文字のまま（部品にならない）。<a> の中の <img> も置ける", function () {
  installFakeDocument({});
  const container = createFakeElement("div");
  appendAspTag(container, '<a href="https://px.a8.net/x">&lt;script&gt;alert(1)&lt;/script&gt;<img src="https://www18.a8.net/0.gif" width="1" height="1" alt=""></a>');
  const link = container.children[0];
  assert.strictEqual(link.children[0].text, "<script>alert(1)</script>");
  assert.strictEqual(link.children[1].tagName, "img");
});

test("計測用画像の有無を調べられる", function () {
  assert.strictEqual(hasAspTagImage(A8_TAG), true);
  assert.strictEqual(hasAspTagImage('<a href="https://px.a8.net/x">a</a>'), false);
  assert.strictEqual(hasAspTagImage(undefined), false);
});
