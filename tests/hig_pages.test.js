/*
 * hig_pages.test.js：5つのページ（index.html・en/index.html・diary/index.html・diary/entry.html・contact.html）の HTML と JS を
 * 文字として読んで、HIG の決まり（requirements_hig.md）を守っているかを確かめるテスト
 * AC-HIG-6（color-scheme・共通の css・切り替えボタンが無い）、AC-HIG-8（ご注意）、AC-HIG-9（共通のバー）、AC-HIG-12（塗りの主役は1つ以下）、
 * AC-HIG-13（写真の一言は写真を使うボタンの下だけ）、AC-HIG-18（↗・戻るリンク）、AC-HIG-19（.reveal が無い）、AC-HIG-23（CSP・外部読み込みが変わらない）。
 * 見た目・44px の測定・ダーク・切り欠きの確認は、ブラウザで確かめた結果を QA 報告に書く。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { PORTAL_FOLDER, PAGE_FILES, readPage } = require("./helpers/css_scan.js");

// 共通の css（どのページも読む）。tokens.css が最初
const SHARED_CSS = ["tokens.css", "site_bar.css", "buttons.css", "motion.css"];
// 新しいタブで開くリンクの読み上げ用の文（日本語版・英語版）
const HINT_JA = "新しいタブで開きます";
const HINT_EN = "opens in a new tab";

/**
 * HTML の <a target="_blank"> を全部取り出す（開始タグと、中の HTML）。
 * @param {string} html HTML の文字
 * @returns {{ tag: string, inner: string }[]} 見つかったリンク
 */
function findBlankLinks(html) {
  const links = [];
  const pattern = /<a\s[^>]*target="_blank"[^>]*>([\s\S]*?)<\/a>/g;
  let match = pattern.exec(html);
  while (match !== null) {
    links.push({ tag: match[0].slice(0, match[0].indexOf(">") + 1), inner: match[1] });
    match = pattern.exec(html);
  }
  return links;
}

/**
 * ページの <link rel="stylesheet"> の css のファイル名を、書いてある順に返す。
 * @param {string} html HTML の文字
 * @returns {string[]} css のファイル名（例：["tokens.css", …]）
 */
function listStylesheets(html) {
  return Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)).map(function (match) {
    return path.posix.basename(match[1]);
  });
}

// ホームと「Yuについて」は、寿司のデザイン（2027-01-01 CEO決定）で、上のバーとボタンの形がほかのページと違う
const SUSHI_PAGES = ["index.html", "yu.html"];

PAGE_FILES.forEach(function (pageFile) {
  const html = readPage(pageFile);
  const isSushi = SUSHI_PAGES.includes(pageFile);

  test("AC-HIG-6：" + pageFile + " は color-scheme の meta があり、共通の css（tokens が最初）を読む。切り替えボタンも明暗の保存も無い", function () {
    assert.ok(html.includes('<meta name="color-scheme" content="light dark">'));
    const sheets = listStylesheets(html);
    assert.strictEqual(sheets[0], "tokens.css", "tokens.css が最初ではありません");
    (isSushi ? ["tokens.css", "home_sushi.css", "motion.css"] : SHARED_CSS).forEach(function (name) {
      assert.ok(sheets.includes(name), name + " を読んでいません");
    });
    assert.strictEqual(sheets[sheets.length - 1], "motion.css", "motion.css は最後に読む");
    const visible = html.replace(/<!--[\s\S]*?-->/g, "");
    assert.ok(!/ダークモード|ライトモード|暗い画面に|明るい画面に|data-theme|theme-toggle/.test(visible), "明暗の切り替えの部品があります");
  });

  test("AC-HIG-9：" + pageFile + " の上のバーは共通の形（nav.bar の中に「● Yu」のロゴ）", function () {
    if (isSushi) { assert.match(html, /<header class="hs-bar"><a href="\.\/">/); return; }
    assert.match(html, /<nav class="bar" aria-label="[^"]+">\s*<a class="bar-logo" href="[^"]+"><i aria-hidden="true"><\/i>Yu<\/a>/);
  });

  test("AC-HIG-19：" + pageFile + " に class=\"reveal\" と reveal_motion.js の読み込みが無い", function () {
    assert.ok(!/class="[^"]*\breveal\b/.test(html));
    assert.ok(!html.includes("reveal_motion.js"));
  });

  test("AC-HIG-18：" + pageFile + " の新しいタブで開くリンクはすべて「↗」と読み上げ用の文を持つ。戻るリンクの文字は決まった2つだけ", function () {
    const hint = pageFile === "en/index.html" ? HINT_EN : HINT_JA;
    findBlankLinks(html).forEach(function (link) {
      assert.ok(link.inner.includes("↗"), pageFile + "：↗ がありません：" + link.tag);
      assert.ok(link.inner.includes(hint), pageFile + "：読み上げ用の文がありません：" + link.tag);
    });
    assert.ok(!html.includes("入口ページへ戻る"));
    assert.ok(!html.includes("ホームに戻る"));
    const backTexts = Array.from(html.matchAll(/<a class="back-link" href="[^"]*">([^<]*)<\/a>/g)).map(function (match) {
      return match[1];
    });
    backTexts.forEach(function (text) {
      assert.ok(["ホームへ戻る", "日記の一覧へ"].includes(text), "戻るリンクの文字が違います：" + text);
    });
  });
});

test("AC-HIG-12：塗りつぶしの主役ボタン（btn-main）は、ホーム＝1つ・お問い合わせ＝1つ・英語版＝1。LINE の緑の塗りはホームの LINE の区画の1つだけ", function () {
  const count = function (html, className) {
    return (html.match(new RegExp('class="[^"]*\\b' + className + '\\b', "g")) || []).length;
  };
  assert.strictEqual(count(readPage("dougu.html"), "btn-main"), 1);
  assert.strictEqual(count(readPage("en/index.html"), "btn-main"), 1); // 12-08 決定：英語版も日本語版と同じ形（主役ボタン1つ）
  assert.strictEqual(count(readPage("contact.html"), "btn-main"), 1);
  assert.strictEqual(count(readPage("dougu.html"), "btn-line"), 1);
  assert.strictEqual(count(readPage("en/index.html"), "btn-line"), 0);
  // 日記の1件の主役はオープンチャット（js/diary_exit_view.js）。LINE の緑ではなく夕焼けの塗り
  const exit = fs.readFileSync(path.join(PORTAL_FOLDER, "js", "diary_exit_view.js"), "utf8");
  assert.ok(exit.includes('"btn btn-main", "オープンチャットで続きを話そう"'));
  assert.ok(!exit.includes("btn-line"));
  // ホームの日記の「読む」・締めくくり・写真のボタンは塗らない
  const home = readPage("dougu.html");
  assert.ok(home.includes('<a class="btn btn-sub" id="end-contact"'));
  assert.ok(home.includes('<a class="btn btn-sub" href="nurie/">'));
  assert.ok(!home.includes("btn-ink"));
});

test("AC-HIG-13（秘書の決定 12-08）：「写真はどこにも送りません」は写真を使うボタンの下にだけ置く。「今日の1枚を塗る（写真なし）」の下には置かない。「通信はしません」「（仮）」が画面に無い", function () {
  const home = readPage("dougu.html");
  const visible = home.replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, "");
  assert.ok(!visible.includes("通信はしません"));
  assert.ok(!visible.includes("（仮）"));
  // 写真を使わない大ボタンから、次の場面（今日の1枚）までの間に、写真の一言が無い
  const ctaBlock = home.slice(home.indexOf('id="go-today"'), home.indexOf('id="today-scene"'));
  assert.ok(!ctaBlock.includes("写真はどこに"), "大ボタンの下に写真の一言があります");
  // 写真を使うボタン（ぬりえシアター）の場面に、写真は送られないことが書いてあり、ボタンはその場面の中にある
  const photoBlock = home.slice(home.indexOf('id="nurie"'), home.indexOf('id="officers"'));
  assert.ok(photoBlock.includes("<span>写真はどこにも送られません</span></li>"));
  assert.ok(photoBlock.includes('href="nurie/"'));
});

test("AC-HIG-8：お問い合わせの「受け付けないもの」の見出しの前に「ご注意」の文字がある（薄い面は contact.css）", function () {
  const html = readPage("contact.html");
  const label = html.indexOf('<p class="contact-caution-label">ご注意</p>');
  const title = html.indexOf('id="contact-refuse-title"');
  assert.ok(label > 0 && label < title);
  const css = fs.readFileSync(path.join(PORTAL_FOLDER, "css", "contact.css"), "utf8");
  assert.match(css, /\.contact-section-caution\{[^}]*background:var\(--surface-2\)/);
});

test("AC-HIG-6：JS が明暗を保存・切り替えしない（prefers-color-scheme を読むのは CSS だけ。localStorage に明暗を入れない）", function () {
  fs.readdirSync(path.join(PORTAL_FOLDER, "js")).forEach(function (name) {
    const code = fs.readFileSync(path.join(PORTAL_FOLDER, "js", name), "utf8");
    assert.ok(!/prefers-color-scheme|color-scheme|data-theme/.test(code), name);
  });
});

test("AC-HIG-23：外から新しく読み込むもの（字・画像・スクリプト）を足していない。5ページの CSP の meta が、ここに書いた決まりのまま", function () {
  PAGE_FILES.forEach(function (pageFile) {
    const html = readPage(pageFile);
    const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    assert.ok(csp.includes("font-src 'none'"), pageFile);
    assert.ok(csp.includes("default-src 'self'"), pageFile);
    assert.ok(!/fonts\.(googleapis|gstatic)/.test(csp), pageFile + " が外部の字を許可しています");
    // style-src は同じサイトの css のみ（ホーム・日記は広告のために 'unsafe-inline' が元からある。お問い合わせは無し）
    assert.ok(/style-src 'self'( 'unsafe-inline')?;/.test(csp), pageFile);
    html.match(/<link rel="stylesheet" href="[^"]+">/g).forEach(function (tag) {
      assert.ok(!/href="(https?:)?\/\//.test(tag), pageFile + "：外部の css");
    });
  });
  assert.ok(readPage("contact.html").includes("style-src 'self'; img-src"));
});
