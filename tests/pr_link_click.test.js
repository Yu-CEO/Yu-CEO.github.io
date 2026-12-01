/*
 * pr_link_click.test.js：js/pr_link_click.js と js/analytics_path.js の planEventCount（紹介リンクが押されたときの計測）の自動テスト
 * 受け入れ基準：AC-13（短い名前だけを1回送る）、AC-14（「トラッキングしない」では送らず、移動は止めない）、AC-15（計測が失敗しても止まらない）
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const { planEventCount } = require("../js/analytics_path.js");
const { startPrLinkClick, handlePrLinkClick, resetPrLinkClickForTest } = require("../js/pr_link_click.js");

// テスト用の仮の送り先（実際のサイトコードではない）
const TEST_CONFIG = { ANALYTICS_ENABLED: true, ANALYTICS_HOST: "test-site.goatcounter.com", ANALYTICS_PUBLIC_HOST: "yu-ceo.github.io" };

/**
 * にせのブラウザを作る（作った画像を record.images に記録する）。
 * @param {object} overrides location・navigator の上書き
 * @returns {object} にせのブラウザ
 */
function makeBrowser(overrides) {
  const record = { images: [] };
  const settings = Object.assign({ navigator: {}, location: {} }, overrides);
  return {
    record: record,
    location: Object.assign({
      protocol: "https:", hostname: "yu-ceo.github.io", pathname: "/diary/entry.html", search: "?date=2026-12-02", hash: ""
    }, settings.location),
    document: {
      referrer: "https://www.tiktok.com/@someone/video/1?secret=x",
      createElement: function (tagName) {
        const element = { tagName: tagName, src: "" };
        record.images.push(element);
        return element;
      }
    },
    navigator: settings.navigator
  };
}

/**
 * <a> の中を押したことにする部品と、それ以外を押したことにする部品を作る。
 * @returns {{ inLink: object, outside: object }}
 */
function makeTargets() {
  return {
    inLink: { closest: function (selector) { return selector === "a" ? {} : null; } },
    outside: { closest: function () { return null; } }
  };
}

test("AC-13：押されると、「pr-短い名前」だけを GoatCounter へ1回送る（p・e・rnd の3つだけ。記事の場所・題名・参照元は含まない）", function () {
  resetPrLinkClickForTest();
  const browser = makeBrowser();
  assert.strictEqual(handlePrLinkClick(makeTargets().inLink, "book-01", TEST_CONFIG, browser), true);
  assert.strictEqual(browser.record.images.length, 1);
  const sent = new URL(browser.record.images[0].src);
  assert.strictEqual(sent.origin, "https://test-site.goatcounter.com");
  assert.strictEqual(sent.pathname, "/count");
  assert.deepStrictEqual(Array.from(sent.searchParams.keys()).sort(), ["e", "p", "rnd"]);
  assert.strictEqual(sent.searchParams.get("p"), "pr-book-01");
  assert.strictEqual(sent.searchParams.get("e"), "true");
  assert.ok(!browser.record.images[0].src.includes("2026-12-02"));
  assert.ok(!browser.record.images[0].src.includes("tiktok"));
});

test("AC-13：同じリンクを何度押しても、送るのは1回だけ", function () {
  resetPrLinkClickForTest();
  const browser = makeBrowser();
  const target = makeTargets().inLink;
  handlePrLinkClick(target, "book-01", TEST_CONFIG, browser);
  assert.strictEqual(handlePrLinkClick(target, "book-01", TEST_CONFIG, browser), false);
  assert.strictEqual(browser.record.images.length, 1);
});

test("AC-13：リンクの外（説明の文字など）を押しても送らない", function () {
  resetPrLinkClickForTest();
  const browser = makeBrowser();
  assert.strictEqual(handlePrLinkClick(makeTargets().outside, "book-01", TEST_CONFIG, browser), false);
  assert.strictEqual(handlePrLinkClick(null, "book-01", TEST_CONFIG, browser), false);
  assert.strictEqual(browser.record.images.length, 0);
});

test("AC-14：「トラッキングしない」（DNT・GPC）がオンなら送らない。移動を止める命令も呼ばない", function () {
  [{ doNotTrack: "1" }, { globalPrivacyControl: true }].forEach(function (navigatorValues) {
    resetPrLinkClickForTest();
    const browser = makeBrowser({ navigator: navigatorValues });
    const listeners = [];
    const tagArea = {
      getAttribute: function () { return "book-01"; },
      addEventListener: function (type, handler) { listeners.push(handler); }
    };
    startPrLinkClick(tagArea, TEST_CONFIG, browser);
    let prevented = false;
    listeners[0]({ target: makeTargets().inLink, preventDefault: function () { prevented = true; } });
    assert.strictEqual(browser.record.images.length, 0);
    assert.strictEqual(prevented, false);
  });
});

test("AC-14：手元（localhost）・計測を止めている設定・名前の形が違うときも送らない", function () {
  resetPrLinkClickForTest();
  const inLink = makeTargets().inLink;
  assert.strictEqual(handlePrLinkClick(inLink, "book-01", TEST_CONFIG, makeBrowser({ location: { hostname: "localhost" } })), false);
  const stopped = Object.assign({}, TEST_CONFIG, { ANALYTICS_ENABLED: false });
  assert.strictEqual(handlePrLinkClick(inLink, "book-01", stopped, makeBrowser()), false);
  assert.strictEqual(handlePrLinkClick(inLink, "Book 01", TEST_CONFIG, makeBrowser()), false);
  assert.strictEqual(handlePrLinkClick(inLink, "book/../x", TEST_CONFIG, makeBrowser()), false);
});

test("AC-15：計測の処理が例外になっても、例外は外に出ない（リンク先へは普通に移動できる）", function () {
  resetPrLinkClickForTest();
  const browser = makeBrowser();
  browser.document.createElement = function () { throw new Error("blocked"); };
  assert.doesNotThrow(function () {
    assert.strictEqual(handlePrLinkClick(makeTargets().inLink, "book-01", TEST_CONFIG, browser), false);
  });
});

test("planEventCount：イベント名は英小文字・数字・ハイフンだけ。送り先は設定のホストに固定", function () {
  const page = { protocol: "https:", hostname: "yu-ceo.github.io", pathname: "/", search: "", referrer: "", randomValue: "a1" };
  assert.strictEqual(planEventCount(TEST_CONFIG, page, "pr-book-01").url, "https://test-site.goatcounter.com/count?p=pr-book-01&e=true&rnd=a1");
  ["PR-x", "pr x", "pr/x", "", "-x", "a".repeat(41), undefined, 5].forEach(function (name) {
    assert.strictEqual(planEventCount(TEST_CONFIG, page, name).send, false, String(name));
  });
});
