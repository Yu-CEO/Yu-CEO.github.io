/*
 * apple_home.test.js：ホームの「製品ページ風」の作り直し（docs/requirements_apple.md）を確かめるテスト
 * AC-A1（場面の並び）、AC-A2（今の機能の部品が残っている）、AC-A3（動きを減らす・JS なしで全部見える）、AC-A4（横はみ出し・切り欠きの作り）、
 * AC-A5（外部の読み込み・専用書体なし）、AC-A6（相対パス）、AC-A7（試作の部品・（仮）が無い）。
 * あわせて、動きの計算（showcase_zoom.js・scroll_reveal.js・bar_current.js）の単体テスト。
 * 見た目そのもの（360px で横スクロールが出ないこと）は、ブラウザで確かめた結果を QA 報告に書く。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { computeZoomProgress } = require("../js/showcase_zoom.js");
const { shouldUseMotion } = require("../js/scroll_reveal.js");
const { markCurrentBarLink } = require("../js/bar_current.js");

const PORTAL_FOLDER = path.join(__dirname, "..");
const read = function (file) { return fs.readFileSync(path.join(PORTAL_FOLDER, file), "utf8"); };
const JA = read("index.html");
const EN = read("en/index.html");
const withoutComments = function (html) { return html.replace(/<!--[\s\S]*?-->/g, ""); };

/**
 * 並びの目印が、書いた順に出てくるかを確かめる。
 * @param {string} html HTML の文字
 * @param {string[]} markers 目印（上から順）
 * @returns {void}
 */
function assertInOrder(html, markers) {
  let last = -1;
  markers.forEach(function (marker) {
    const position = html.indexOf(marker, last + 1);
    assert.ok(position > last, marker + " が見つからないか、順番が違います");
    last = position;
  });
}

test("AC-A1：日本語版は メニュー→最初の画面→今日の1枚→ぬりえシアター→AI役員→夜の一言→日記→無料の道具→LINE→道具箱→締め→注意書き の並び", function () {
  assertInOrder(withoutComments(JA), ['<nav class="bar"', 'id="top"', 'id="today-scene"', 'id="nurie"', 'id="officers"', 'id="boss-h"',
    'id="diary-latest"', 'id="tools"', 'id="line-panel"', 'id="toolbox"', 'id="end-title"', '<footer class="note"']);
});

test("AC-A1：英語版は メニュー→最初の画面→今日の1枚→ぬりえシアター→夜の一言→注意書き の並び（英語版に置く区画だけ）", function () {
  assertInOrder(withoutComments(EN), ['<nav class="bar"', 'id="top"', 'id="go-today"', 'id="showcase"', 'id="today-scene"', 'id="nurie"', 'id="boss-h"', '<footer class="note"']);
});

test("AC-A1：上のメニューに「塗る・道具・日記」の場面リンクと English があり、TikTok は注意書きの中（上）にある", function () {
  const bar = JA.slice(JA.indexOf('<nav class="bar"'), JA.indexOf("</nav>"));
  ["#today-scene", "#tools", "#diary-latest"].forEach(function (href) {
    assert.ok(bar.includes('href="' + href + '" data-nav'), href);
  });
  assert.ok(bar.includes("English"));
  assert.ok(!bar.includes("bar-tiktok"));
  const footer = JA.slice(JA.indexOf('<footer class="note"'));
  assert.ok(footer.indexOf('id="bar-tiktok"') > 0 && footer.indexOf('id="bar-tiktok"') < footer.indexOf("<p>"));
});

test("AC-A1：場面の id（メニューのリンク先）が実在する", function () {
  ["today-scene", "tools", "diary-latest"].forEach(function (id) {
    assert.ok(JA.includes('id="' + id + '"'), id);
  });
});

test("AC-A2：今のホームの部品（塗り絵・日記・道具・LINE・道具箱・計測・広告）の id と script が残っている", function () {
  ["today", "canvas", "art", "paint-done", "paint-hint", "paint-auto", "today-title", "officer-faces", "officer-name", "officer-line",
    "diary-ok", "diary-latest-card", "diary-recent-list", "diary-retry", "tool-list", "line-openchat", "line-official", "toolbox-genres",
    "go-today", "last-updated", "company-days"].forEach(function (id) {
    assert.ok(JA.includes('id="' + id + '"'), id);
  });
  ["js/main.js", "js/adsense_loader.js", "js/gtm_loader.js", "js/analytics_beacon.js", "js/toolbox_view.js", "js/tools_view.js", "js/diary_latest_panel.js"].forEach(function (file) {
    assert.ok(JA.includes('src="' + file + '"'), file);
  });
  ["today", "canvas", "art", "today-title", "paint-auto", "last-updated"].forEach(function (id) {
    assert.ok(EN.includes('id="' + id + '"'), "en " + id);
  });
});

test("AC-A2：今日の1枚から「AI役員のひとこと」を外している（役員の場面に任せる）", function () {
  assert.ok(!JA.includes('id="today-quote"') && !EN.includes('id="today-quote"'));
});

test("AC-A2：主役ボタン（塗りのボタン）は日本語版の最初の画面の1つだけで、アバターより上にある", function () {
  assert.strictEqual((JA.match(/class="[^"]*\bbtn-main\b/g) || []).length, 1);
  assert.ok(JA.indexOf('id="go-today"') < JA.indexOf('id="showcase"'));
});

test("AC-A2：「AIで作ったアバター」の表記が、最初の札・写真の下・夜の一言の3か所にある。アバターの大きな写真は最初の画面と夜の一言の2回", function () {
  const text = withoutComments(JA).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, "");
  assert.ok(text.includes("Yuの画像はAIで作ったアバターです（顔出しなし）"));
  assert.ok(text.includes("この画像は、AIで作ったアバターです。"));
  assert.ok(text.includes("Yuの画像もAIで作ったアバターです。"));
  assert.strictEqual((JA.match(/src="assets\/yu\.jpg"/g) || []).length, 2);
});

test("AC-A3：動きは <html class=\"motion\"> のときだけ。.rv を隠す規則は必ず .motion の下にあり、動きを減らす設定では全部見える", function () {
  const css = read("css/home_motion.css");
  assert.ok(!/(^|\n)\.rv\s*\{[^}]*opacity:0/.test(css), ".rv だけで隠しています（JS が動かないと見えなくなります）");
  assert.ok(/\.motion \.rv\{opacity:0/.test(css));
  assert.ok(/@media \(prefers-reduced-motion:reduce\)\{[\s\S]*\.showcase figure\{transform:none\}[\s\S]*\.motion \.rv\{opacity:1;transform:none\}/.test(css));
  assert.match(css, /\.showcase\{--p:1\}/, "JS が動かないときのアバターは最初から拡大しきった大きさ");
});

test("AC-A3：shouldUseMotion は、観察の機能が使えて動きを減らす設定でないときだけ true", function () {
  assert.strictEqual(shouldUseMotion(true, false), true);
  assert.strictEqual(shouldUseMotion(true, true), false);
  assert.strictEqual(shouldUseMotion(false, false), false);
});

test("AC-A3：アバターの拡大の進み具合は、画面の下で0・上30%で1・その間は連続（0〜1に収まる）", function () {
  assert.strictEqual(computeZoomProgress(800, 800), 0);
  assert.strictEqual(computeZoomProgress(1200, 800), 0);
  assert.strictEqual(computeZoomProgress(240, 800), 1);
  assert.strictEqual(computeZoomProgress(-300, 800), 1);
  const middle = computeZoomProgress(520, 800);
  assert.ok(middle > 0 && middle < 1);
  assert.strictEqual(computeZoomProgress(100, 0), 0); // 画面の高さが取れないときも壊れない
});

test("AC-A3：メニューの現在地の印は、合うリンクだけに aria-current=true", function () {
  const makeLink = function (href) {
    const attributes = { href: href };
    return { getAttribute: function (name) { return attributes[name]; }, setAttribute: function (name, value) { attributes[name] = value; }, attributes: attributes };
  };
  const links = [makeLink("#today-scene"), makeLink("#tools"), makeLink("#diary-latest")];
  assert.strictEqual(markCurrentBarLink(links, "tools"), 1);
  assert.deepStrictEqual(links.map(function (link) { return link.attributes["aria-current"]; }), ["false", "true", "false"]);
  assert.strictEqual(markCurrentBarLink(links, "unknown"), 0);
});

test("AC-A4：360px 幅で横スクロールが出ない作り（本文は overflow-x を止め、左右の余白は切り欠きの変数、バーの各リンクは44px以上）", function () {
  assert.match(read("css/home_base.css"), /body\.home-page\{overflow-x:hidden\}/);
  assert.ok(JA.includes('<body class="home-page">') && EN.includes('<body class="home-page">'));
  const bar = read("css/home_bar.css");
  assert.match(bar, /\.home-page \.bar-link\{[^}]*min-width:var\(--tap\)/);
  assert.match(read("css/home_base.css"), /\.scene\{padding:var\(--scene-y\) var\(--pad-r\) var\(--scene-y\) var\(--pad-l\)/);
  assert.match(read("css/home_hero.css"), /\.hero\{padding:var\(--sp-6\) var\(--pad-r\) 0 var\(--pad-l\)/);
});

test("AC-A4：ダークの値（--bg-alt・--glass・--shadow-lg）が tokens.css の明るい画面とダークの両方にある", function () {
  const tokens = read("css/tokens.css");
  ["--bg-alt", "--glass", "--glass-solid", "--shadow-lg"].forEach(function (name) {
    assert.strictEqual(tokens.split(name + ":").length - 1, 2, name);
  });
});

test("AC-A4：大きな見出しの文字の大きさは clamp で、一文は17px未満にならない", function () {
  const tokens = read("css/tokens.css");
  assert.match(tokens, /--fs-hero:clamp\(36px,10vw,80px\)/);
  assert.match(tokens, /--fs-lead:clamp\(17px,4\.8vw,24px\)/);
});

test("AC-A5：外部の読み込み（CDN・Webフォント）を足していない。書体はシステムの字", function () {
  ["home_base.css", "home_bar.css", "home_hero.css", "home_motion.css", "home_tools.css", "home_officers.css"].forEach(function (name) {
    assert.ok(!/url\(|@import|@font-face/.test(read("css/" + name)), name);
  });
  [JA, EN].forEach(function (html) {
    const page = withoutComments(html);
    assert.ok(!/<link rel="stylesheet"[^>]*href="https?:/.test(page));
    assert.ok(!/<script[^>]*src="https?:/.test(page));
  });
  assert.ok(!/Apple|apple/.test(withoutComments(JA).replace(/apple-touch-icon/g, "")));
});

test("AC-A6：ページ内のリンク・読み込みは相対パス（/ や http で始まる src・href は、外へ出るリンクと canonical 等だけ）", function () {
  [JA, EN].forEach(function (html) {
    const page = withoutComments(html);
    const stylesheets = page.match(/<link rel="stylesheet" href="[^"]+"/g);
    stylesheets.forEach(function (tag) { assert.ok(!/href="(\/|https?:)/.test(tag), tag); });
    const scripts = page.match(/<script src="[^"]+"/g);
    scripts.forEach(function (tag) { assert.ok(!/src="(\/|https?:)/.test(tag), tag); });
    const images = page.match(/<img [^>]*src="[^"]+"/g);
    images.forEach(function (tag) { assert.ok(!/src="(\/|https?:)/.test(tag), tag); });
  });
});

test("AC-A7：試作の「確認用」パネルと「（仮）」の文字が本番に入っていない", function () {
  [JA, EN].forEach(function (html) {
    const page = withoutComments(html);
    assert.ok(!page.includes("確認用") && !page.includes("（仮）") && !page.includes("proto"));
  });
  ["home_base.css", "home_bar.css", "home_hero.css", "home_motion.css"].forEach(function (name) {
    assert.ok(!read("css/" + name).includes(".proto"), name);
  });
});
