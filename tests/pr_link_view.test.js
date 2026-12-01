/*
 * pr_link_view.test.js：js/pr_link_view.js（日記の紹介枠の表示・置く場所・ブロック時に枠ごと消す動き）の自動テスト
 * 受け入れ基準：AC-11（記事の下に枠が1つ。「PR」「広告リンクを含みます」）、AC-12（設定がなければ出ない）、
 *   AC-15（失敗しても止まらない）、AC-16（広告っぽい class・id がない）、AC-18（「おすすめ」がない）
 * Node.js にはブラウザの画面がないので、tests/helpers/fake_dom.js の「にせの画面」に、置き換え・取り除き・探す動きを足して使う。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { createFakeElement, findAllByClass, findByClass, installFakeDocument } = require("./helpers/fake_dom.js");
const { startPrLink, buildPrLinkDisclaimer } = require("../js/pr_link_view.js");
const { ASP_LIST } = require("../js/site_config.js");

const DATE = "2026-12-02";
const A8_TAG = '<a href="https://px.a8.net/svt/ejp?a8mat=TEST" rel="nofollow">テスト商品</a><img border="0" width="1" height="1" src="https://www18.a8.net/0.gif?a8mat=TEST" alt="">';
const ENTRY = {
  linkName: "rakuten-item-01", kind: "used", name: "テスト商品", note: "ふだんから使っています。",
  asp: "a8", destination: "楽天市場", tag: A8_TAG
};
const TEST_CONFIG = { ANALYTICS_ENABLED: true, ANALYTICS_HOST: "test-site.goatcounter.com", ANALYTICS_PUBLIC_HOST: "yu-ceo.github.io" };

// 紹介の枠の見た目を左右する、広告ブロックに消されやすい言葉（AC-16）
const BLOCKED_WORDS = ["ad", "ads", "adv", "banner", "sponsor"];

/**
 * 部品の中から、決まったタグの最初の部品を探す（中の部品も探す）。
 * @param {object} element 探す場所
 * @param {string} tagName タグの名前
 * @returns {object|null} 見つかった部品
 */
function findFirstByTag(element, tagName) {
  for (const child of element.children) {
    if (child.tagName === tagName) return child;
    const inner = findFirstByTag(child, tagName);
    if (inner !== null) return inner;
  }
  return null;
}

/**
 * 日記1件の場所（中に「今日の学び」と出口が入っている）と、にせの画面を用意する。
 * linkHeight が 0 なら、広告ブロックに隠されたリンク（高さ0）になる。
 * @param {number} linkHeight リンクの高さ
 * @returns {{ area: object, exitBox: object, takeaway: object, removed: object[], scheduled: object[] }}
 */
function setup(linkHeight) {
  installFakeDocument({});
  const removed = [];
  const originalCreate = document.createElement;
  document.createElement = function (tagName) {
    const element = originalCreate(tagName);
    element.querySelector = function (selector) { return findFirstByTag(this, selector); };
    element.remove = function () { removed.push(this); };
    element.offsetHeight = linkHeight;
    element.insertBefore = function (child, reference) {
      this.children.splice(this.children.indexOf(reference), 0, child);
    };
    return element;
  };
  const area = document.createElement("main");
  const takeaway = document.createElement("section");
  takeaway.className = "d-take";
  const exitBox = document.createElement("div");
  exitBox.className = "d-cta";
  area.appendChild(takeaway);
  area.appendChild(exitBox);
  return { area: area, exitBox: exitBox, takeaway: takeaway, removed: removed, scheduled: [] };
}

/**
 * startPrLink に渡す部品を作る。時間をおく処理は、すぐ動かさず scheduled に貯めておく（あとで1つずつ動かせるように）。
 * @param {object} data PR_LINK_DATA の代わり
 * @param {object[]} scheduled 貯めておく場所
 * @returns {object} startPrLink の第3引数
 */
function makeParts(data, scheduled) {
  return {
    data: data,
    aspList: ASP_LIST,
    config: TEST_CONFIG,
    environment: {
      location: { protocol: "https:", hostname: "yu-ceo.github.io", pathname: "/diary/entry.html", search: "" },
      document: { referrer: "", createElement: function () { return { src: "" }; } },
      navigator: {},
      setTimeout: function (action, delayMs) { scheduled.push({ action: action, delayMs: delayMs }); }
    }
  };
}

test("AC-11：設定がある日は、「今日の学び」のあと・出口の前に枠が1つだけ置かれ、PR帯と「広告リンクを含みます」がある", function () {
  const parts = setup(20);
  const data = {};
  data[DATE] = [ENTRY];
  const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
  assert.deepStrictEqual(parts.area.children, [parts.takeaway, box, parts.exitBox]);
  assert.strictEqual(findAllByClass(parts.area, "d-used").length, 1);
  const band = findByClass(box, "d-used-pr");
  assert.strictEqual(band.textContent, "PR広告リンクを含みます");
  assert.strictEqual(findByClass(box, "d-used-kicker").textContent, "この記事で使っている物");
  assert.strictEqual(findByClass(box, "d-used-name").textContent, "テスト商品");
  assert.strictEqual(findByClass(box, "d-used-note").textContent, "ふだんから使っています。");
  assert.strictEqual(findByClass(box, "d-used-dest").textContent, "楽天市場のページが開きます");
});

test("タグはそのまま置かれ、rel・target を足さない。計測用の名前は枠の側に持つ", function () {
  const parts = setup(20);
  const data = {};
  data[DATE] = [ENTRY];
  const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
  const tagArea = findByClass(box, "d-used-tag");
  assert.strictEqual(tagArea.getAttribute("data-link-name"), "rakuten-item-01");
  const link = tagArea.children[0];
  assert.deepStrictEqual(link.attributes, { href: "https://px.a8.net/svt/ejp?a8mat=TEST", rel: "nofollow" });
  assert.strictEqual(tagArea.children[1].tagName, "img");
});

test("kind が book のときの小見出しは「この記事で読んでいる本」", function () {
  const parts = setup(20);
  const data = {};
  data[DATE] = [Object.assign({}, ENTRY, { kind: "book" })];
  const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
  assert.strictEqual(findByClass(box, "d-used-kicker").textContent, "この記事で読んでいる本");
});

test("AC-12：設定がない日・正しくない設定・2件以上の設定では、枠を置かない。例外も出ない", function () {
  const bad = {};
  bad[DATE] = [Object.assign({}, ENTRY, { tag: "<script>x</script>" })];
  const two = {};
  two[DATE] = [ENTRY, ENTRY];
  [{}, bad, two, null].forEach(function (data) {
    const parts = setup(20);
    const originalWarn = console.warn;
    console.warn = function () {};
    const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
    console.warn = originalWarn;
    assert.strictEqual(box, null);
    assert.strictEqual(parts.area.children.length, 2);
    assert.strictEqual(parts.scheduled.length, 0);
  });
});

test("出口が見つからないときは、いちばん後ろに置く", function () {
  const parts = setup(20);
  parts.area.children.pop();
  const data = {};
  data[DATE] = [ENTRY];
  const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
  assert.strictEqual(parts.area.children[parts.area.children.length - 1], box);
});

test("広告ブロックでリンクの高さが0（隠された）なら、確認のときに枠ごと取り除く。見えていれば残す", function () {
  const hidden = setup(0);
  const data = {};
  data[DATE] = [ENTRY];
  const box = startPrLink(hidden.area, DATE, makeParts(data, hidden.scheduled));
  assert.strictEqual(hidden.scheduled.length, 2);
  assert.deepStrictEqual(hidden.scheduled.map(function (item) { return item.delayMs; }), [0, 1500]);
  hidden.scheduled.forEach(function (item) { item.action(); });
  assert.ok(hidden.removed.includes(box));

  const visible = setup(20);
  const shownBox = startPrLink(visible.area, DATE, makeParts(data, visible.scheduled));
  visible.scheduled.forEach(function (item) { item.action(); });
  assert.ok(!visible.removed.includes(shownBox));
});

test("AC-15：確認の処理が例外になっても、外には出ない（記事の表示は止まらない）", function () {
  const parts = setup(20);
  const data = {};
  data[DATE] = [ENTRY];
  const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
  box.querySelector = function () { throw new Error("blocked"); };
  assert.doesNotThrow(function () {
    parts.scheduled.forEach(function (item) { item.action(); });
  });
});

test("AC-16：枠の class・id に ad・ads・banner・sponsor などの言葉を使っていない", function () {
  const parts = setup(20);
  const data = {};
  data[DATE] = [ENTRY];
  const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
  const names = [];
  const stack = [box];
  while (stack.length > 0) {
    const element = stack.pop();
    names.push(String(element.className), String(element.id));
    element.children.forEach(function (child) { stack.push(child); });
  }
  names.join(" ").split(/[\s_-]+/).forEach(function (word) {
    assert.ok(!BLOCKED_WORDS.includes(word.toLowerCase()), "広告っぽい名前があります：" + word);
  });
});

test("AC-18：枠に出る文字に「おすすめ」がない。注意書きは、計測用の画像があるタグのときだけ画像の通信の説明が入る", function () {
  const withImage = buildPrLinkDisclaimer(A8_TAG, "A8.net");
  const withoutImage = buildPrLinkDisclaimer('<a href="https://px.a8.net/x">a</a>', "A8.net");
  assert.ok(withImage.includes("アフィリエイトサービス（A8.net）の計測用の画像"));
  assert.ok(!withoutImage.includes("計測用の画像"));
  assert.ok(withoutImage.includes("報酬が入ることがあります"));
  const parts = setup(20);
  const data = {};
  data[DATE] = [ENTRY];
  const box = startPrLink(parts.area, DATE, makeParts(data, parts.scheduled));
  assert.ok(!box.textContent.includes("おすすめ"));
});
