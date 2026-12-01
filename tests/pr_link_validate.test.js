/*
 * pr_link_validate.test.js：js/pr_link_validate.js と js/pr_link_data.js（日記の紹介枠のデータの検査）の自動テスト
 * 受け入れ基準：AC-11（正しい設定は選ばれる）、AC-12（設定なし・https でない・2件以上は枠を出さない）、AC-18（「おすすめ」という言葉が無い）
 * タグは、テスト用のダミー（実在しない a8mat・a_id）を使う。実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { pickPrLink, findPrLinkProblems, PR_LINK_BANNED_WORDS } = require("../js/pr_link_validate.js");
const { PR_LINK_DATA } = require("../js/pr_link_data.js");
const { ASP_LIST } = require("../js/site_config.js");

const DATE = "2026-12-02";
const GOOD_TAG = '<a href="//af.moshimo.com/af/c/click?a_id=TEST" rel="nofollow">テストの本</a><img src="//i.moshimo.com/af/i/impression?a_id=TEST" width="1" height="1" style="border:none;" alt="">';
const GOOD_ENTRY = {
  linkName: "book-01", kind: "book", name: "テストの本", note: "迷ったときに読み返しています。",
  asp: "moshimo", destination: "楽天ブックス", tag: GOOD_TAG
};

/**
 * 見本の紹介の写しに、一部の項目を上書きして返す。
 * @param {object} changes 上書きする項目
 * @returns {object} 新しい紹介
 */
function withChanges(changes) {
  return Object.assign({}, GOOD_ENTRY, changes);
}

test("AC-11：正しい設定がある日は、その1件とASPが選ばれる", function () {
  const data = {};
  data[DATE] = [GOOD_ENTRY];
  const picked = pickPrLink(data, DATE, ASP_LIST);
  assert.strictEqual(picked.entry, GOOD_ENTRY);
  assert.strictEqual(picked.asp.id, "moshimo");
  assert.deepStrictEqual(picked.problems, []);
});

test("AC-12：設定がない日・データが空のときは、枠を出さず、理由（コンソールの文）も出さない", function () {
  const data = { "2026-12-03": [GOOD_ENTRY] };
  assert.deepStrictEqual(pickPrLink({}, DATE, ASP_LIST), { entry: null, asp: null, problems: [] });
  assert.deepStrictEqual(pickPrLink(data, DATE, ASP_LIST).entry, null);
  assert.strictEqual(pickPrLink(null, DATE, ASP_LIST).entry, null);
  assert.strictEqual(pickPrLink(data, "abc", ASP_LIST).entry, null);
  assert.strictEqual(pickPrLink(data, undefined, ASP_LIST).entry, null);
});

test("AC-12：今の本番データ（pr_link_data.js）は、書いた日が全部検査を通る（今は空で、どの日も枠が出ない）", function () {
  Object.keys(PR_LINK_DATA).forEach(function (date) {
    const picked = pickPrLink(PR_LINK_DATA, date, ASP_LIST);
    assert.deepStrictEqual(picked.problems, [], date + " の紹介が検査を通りません");
    assert.notStrictEqual(picked.entry, null, date);
  });
});

test("AC-12：URLが https:// で始まらない・許可外のホスト・タグが危ない・タグが空の設定は、枠を出さず理由が返る", function () {
  const badTags = [
    GOOD_TAG.replace("//af.moshimo.com", "http://af.moshimo.com"),
    GOOD_TAG.replace("//af.moshimo.com", "https://example.com"),
    "<script>alert(1)</script>",
    ""
  ];
  badTags.forEach(function (tag) {
    const data = {};
    data[DATE] = [withChanges({ tag: tag })];
    const picked = pickPrLink(data, DATE, ASP_LIST);
    assert.strictEqual(picked.entry, null, tag);
    assert.ok(picked.problems.length > 0, tag);
  });
});

test("AC-12：1記事に2件以上の設定は、枠を出さない（1記事1リンクまで）", function () {
  const two = {};
  two[DATE] = [GOOD_ENTRY, withChanges({ linkName: "book-02" })];
  const picked = pickPrLink(two, DATE, ASP_LIST);
  assert.strictEqual(picked.entry, null);
  assert.ok(picked.problems[0].includes("1件まで"));
  const empty = {};
  empty[DATE] = [];
  assert.strictEqual(pickPrLink(empty, DATE, ASP_LIST).entry, null);
  const notArray = {};
  notArray[DATE] = GOOD_ENTRY;
  assert.strictEqual(pickPrLink(notArray, DATE, ASP_LIST).entry, null);
});

test("必須の項目がない・知らない項目・決まった値でない・文字数超えは、枠を出さない。文字数ちょうどは通る", function () {
  const noName = withChanges({});
  delete noName.name;
  const badEntries = [
    noName,
    withChanges({ extra: "x" }),
    withChanges({ kind: "ad" }),
    withChanges({ linkName: "Book 01" }),
    withChanges({ linkName: "あ" }),
    withChanges({ linkName: "a".repeat(41) }),
    withChanges({ asp: "xyz" }),
    withChanges({ name: "あ".repeat(41) }),
    withChanges({ note: "あ".repeat(101) }),
    withChanges({ destination: "あ".repeat(21) }),
    null,
    "文字"
  ];
  badEntries.forEach(function (entry) {
    assert.ok(findPrLinkProblems(entry, ASP_LIST).length > 0, JSON.stringify(entry));
  });
  assert.deepStrictEqual(findPrLinkProblems(GOOD_ENTRY, ASP_LIST), []);
  const atLimit = withChanges({ name: "あ".repeat(40), note: "い".repeat(100), destination: "う".repeat(20), linkName: "a".repeat(40) });
  assert.deepStrictEqual(findPrLinkProblems(atLimit, ASP_LIST), []);
});

test("AC-18：「おすすめ」などの言葉が名前・ひとこと・移動先に入っていると、枠を出さない", function () {
  assert.ok(PR_LINK_BANNED_WORDS.includes("おすすめ"));
  PR_LINK_BANNED_WORDS.forEach(function (word) {
    ["name", "note", "destination"].forEach(function (fieldName) {
      const changes = {};
      changes[fieldName] = "あ" + word;
      assert.ok(findPrLinkProblems(withChanges(changes), ASP_LIST).length > 0, fieldName + "：" + word);
    });
  });
});

test("紹介枠は文字リンクだけ。<a> の中に画像があるタグは止め、リンクの外の計測用画像は通る", function () {
  const imageInLink = '<a href="https://px.a8.net/x"><img src="https://www18.a8.net/p.jpg" width="300" height="250" alt=""></a>';
  assert.ok(findPrLinkProblems(withChanges({ asp: "a8", tag: imageInLink }), ASP_LIST).some(function (text) { return text.includes("文字リンクだけ"); }));
  assert.deepStrictEqual(findPrLinkProblems(GOOD_ENTRY, ASP_LIST), []);
});
