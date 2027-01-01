/*
 * home_trust_static.test.js：日本語の入口（index.html・css/）の「安心して押せる」直しを、文字として読んで確かめるテスト
 * 仕様 requirements_trust.md の AC-1（運営者の1行）、AC-4・AC-5（ボタンの順と大きさ・3項目）、AC-7（動きを控えめに）、
 * AC-14（保存場所を増やさない）、AC-18・AC-20（日英の切り替えと hreflang）、AC-19（勝手に移さない）、AC-29・AC-30（書いてはいけない言葉）。
 * 見た目そのもの（360・390・1280px の横はみ出し）は、ブラウザで確認した結果を QA 報告に書く。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const PORTAL_FOLDER = path.join(__dirname, "..");
// 新しいホーム（3つの alternate はこちらに置く）
const HOME_HTML = fs.readFileSync(path.join(PORTAL_FOLDER, "index.html"), "utf8");
const INDEX_HTML = fs.readFileSync(path.join(PORTAL_FOLDER, "dougu.html"), "utf8");
const readCss = function (name) { return fs.readFileSync(path.join(PORTAL_FOLDER, "css", name), "utf8"); };
const readJs = function (name) { return fs.readFileSync(path.join(PORTAL_FOLDER, "js", name), "utf8"); };
// 今回足した・変えた JS（言語の自動切り替えや保存場所を使っていないかを見る対象）
const TRUST_JS_FILES = ["daily_today.js", "paint_text_ja.js", "paint_text_en.js", "paint_names_en.js", "officer_quotes_en.js",
  "last_updated_view.js", "today_card_view.js", "today_jump.js", "main_en.js", "main.js", "paint_view.js"];

/**
 * 画面に見える文字だけを取り出す（コメント・script・style・タグを除く）。
 * @param {string} html HTML の文字
 * @returns {string} 見える文字
 */
function visibleText(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, "");
}

test("AC-1：運営者の1行・置いている物・AIのアバターの説明が、見出しより上にあり、「エンジニア」の語が見える文字に無い", function () {
  const text = visibleText(INDEX_HTML);
  assert.ok(text.includes("会社員のYuが個人で運営しています。"));
  assert.ok(text.includes("AIと作った無料の道具と、AI役員会議の日記を置いています。"));
  assert.ok(text.includes("Yuの画像はAIで作ったアバターです（顔出しなし）"));
  assert.ok(!text.includes("エンジニア"));
  assert.ok(INDEX_HTML.indexOf("会社員のYuが個人で運営しています。") < INDEX_HTML.indexOf("<h1>"));
  assert.ok(INDEX_HTML.includes('id="last-updated" hidden'), "最終更新は、日記を読めるまで隠しておく");
});

test("AC-4・AC-5：一番大きいボタンは「今日の1枚を塗る（写真なし）」で今日の1枚へ移り、写真のボタンは今日の1枚より下で、すぐ上に3項目がある（製品ページ風の並び）", function () {
  assert.ok(visibleText(INDEX_HTML).includes("今日の1枚を塗る（写真なし）"));
  assert.ok(INDEX_HTML.includes('<a class="btn btn-main" id="go-today" href="#today">'));
  const goToday = INDEX_HTML.indexOf('id="go-today"');
  const card = INDEX_HTML.indexOf('id="today"');
  const photoButton = INDEX_HTML.indexOf('<a class="btn btn-sub" href="nurie/">');
  const safeList = INDEX_HTML.indexOf('<ul class="safe-list">');
  assert.ok(goToday > 0 && goToday < card && card < safeList && safeList < photoButton);
  // 大きな3語の下に、今までの文をそのまま置く
  ["写真を選ぶと、この端末の中で塗り絵の動画になります", "写真はどこにも送られません", "無料・登録なし"].forEach(function (sentence) {
    assert.ok(INDEX_HTML.includes("<span>" + sentence + "</span></li>"), sentence);
  });
  ["端末の中だけ", "送らない", "無料"].forEach(function (word) {
    assert.ok(INDEX_HTML.includes("<b>" + word + "</b>"), word);
  });
});

test("AC-5：写真のボタンは大ボタンより小さく、3項目の文字は本文（.lead）と同じ以上の大きさ", function () {
  // 数字は css/tokens.css の1か所（大ボタン＝主役 --btn-lg、写真のボタン＝標準 --btn-md）
  const base = readCss("tokens.css");
  const hero = readCss("home_hero.css");
  const bigButton = Number(base.match(/--btn-lg:(\d+)px/)[1]);
  const smallButton = Number(base.match(/--btn-md:(\d+)px/)[1]);
  assert.ok(smallButton < bigButton && smallButton >= 44);
  const itemSize = Number(base.match(/--fs-body:(\d+)px/)[1]);
  const leadSize = Number(base.match(/--fs-sub:(\d+)px/)[1]);
  assert.ok(hero.includes(".lead{font-size:var(--fs-sub)") && /\.safe-list li\{[^}]*font-size:var\(--fs-body\)/.test(hero));
  assert.ok(itemSize >= leadSize);
});

test("AC-7：開いたときの紙ふぶきを出さない。紙ふぶきは塗り終えたときだけで、動きを減らす設定では出ない", function () {
  assert.ok(!/dropConfetti/.test(readJs("main.js")) && !/dropConfetti/.test(readJs("main_en.js")));
  assert.ok(readJs("paint_view.js").includes("byUser && unpaintedRegions(state).length === 0"));
  assert.ok(readJs("confetti.js").includes("prefers-reduced-motion: reduce"));
});

test("AC-7：開いたあと勝手に動き続けるもの（無限の動き・setInterval）が、入口の CSS・今回の JS に無い", function () {
  ["home_base.css", "home_hero.css", "home_today.css", "home_note.css", "home_motion.css"].forEach(function (name) {
    assert.ok(!/infinite/.test(readCss(name)), name);
  });
  TRUST_JS_FILES.forEach(function (name) {
    assert.ok(!/setInterval|requestAnimationFrame/.test(readJs(name)), name);
  });
});

test("AC-14・AC-19：今回の JS は、ブラウザの言語・地域で別のページへ移さず、言語を保存せず、保存場所を新しく使わない", function () {
  TRUST_JS_FILES.forEach(function (name) {
    const code = readJs(name);
    assert.ok(!/navigator\.language|navigator\.languages|Intl\.DateTimeFormat|location\.(href|replace|assign)\s*=?\s*\(?/.test(code.replace(/\/\*[\s\S]*?\*\//g, "")), name + " に言語での切り替えの疑いがあります");
    if (name !== "main.js") {
      assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(code), name + " が保存場所を使っています");
    }
  });
  // main.js の保存は、これまでの「AI役員の最初の発言の番号」だけ（言語・今日の1枚は保存しない）
  const saved = readJs("main.js").match(/pickForThisVisit\("[^"]+"/g);
  assert.deepStrictEqual(saved, ['pickForThisVisit("home-officer"']);
});

test("AC-18・AC-20：日本語版は lang=ja。上の帯に English のリンク（hreflang・lang つき）と、3つの alternate がある", function () {
  assert.ok(INDEX_HTML.includes('<html lang="ja">'));
  assert.ok(INDEX_HTML.includes('<a class="bar-link bar-lang" href="en/" hreflang="en" lang="en">English</a>'));
  assert.ok(HOME_HTML.includes('<link rel="alternate" hreflang="ja" href="https://yu-ceo.pages.dev/">'));
  assert.ok(HOME_HTML.includes('<link rel="alternate" hreflang="en" href="https://yu-ceo.pages.dev/en/">'));
  assert.ok(HOME_HTML.includes('<link rel="alternate" hreflang="x-default" href="https://yu-ceo.pages.dev/">'));
});

test("AC-29・AC-30：日本語の画面の文言に、すすめる言葉・あおる言葉が無い", function () {
  const sentences = [visibleText(INDEX_HTML), fs.readFileSync(path.join(PORTAL_FOLDER, "js", "paint_text_ja.js"), "utf8")].join("\n");
  ["おすすめ", "オススメ", "儲かる", "買うべき", "当選", "今すぐ", "限定", "プレゼント"].forEach(function (word) {
    assert.ok(!sentences.includes(word), word);
  });
});

test("AC-1：Yu の小さな画像（assets/yu_icon.webp）は実在し、写真ではなく小さい（5KB以下）", function () {
  const icon = fs.readFileSync(path.join(PORTAL_FOLDER, "assets", "yu_icon.webp"));
  assert.strictEqual(icon.toString("ascii", 8, 12), "WEBP");
  assert.ok(icon.length < 5 * 1024);
});
