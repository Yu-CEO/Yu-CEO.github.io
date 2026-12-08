/*
 * hig_css_rules.test.js：css/ の全ファイルを文字として読んで、HIG の決まり（requirements_hig.md）を守っているかを確かめるテスト
 * AC-HIG-1（文字は12px以上・本文17px）、AC-HIG-2（太さは400／600／800だけ）、AC-HIG-5（body.theme- が無い）、
 * AC-HIG-9（上のバーは sticky・高さを固定しない）、AC-HIG-10（切り欠きの変数）、AC-HIG-15・16（ボタンの高さ・枠の色・間）、
 * AC-HIG-17（道しるべは文字と下線だけ）、AC-HIG-19・20（浮き上がりが無い・動きを減らす）、AC-HIG-23（外部の読み込みが無い）。
 * 実機での見た目（360・390・1280px の横はみ出し・44px の測定・切り欠きの確認）は、ブラウザで確かめた結果を QA 報告に書く。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { PORTAL_FOLDER, readAllCss, findDeclarations } = require("./helpers/css_scan.js");

const ALL_CSS = readAllCss();
// 文字の最小（px）。これより小さい字は使わない
const MIN_FONT_PX = 12;
// 使ってよい太さ。変数 var(--fw-*) か、この数字だけ
const ALLOWED_WEIGHTS = ["400", "600", "800"];

/**
 * 名前の合う CSS の規則（{ } の中身）を、セレクタの文字で探して返す。
 * @param {string} code CSS
 * @param {string} selector 例 ".bar"
 * @returns {string[]} 見つかった規則の中身（セレクタが完全に一致するものだけ）
 */
function findRuleBodies(code, selector) {
  const bodies = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match = pattern.exec(code);
  while (match !== null) {
    const selectors = match[1].split(",").map(function (text) { return text.trim(); });
    if (selectors.includes(selector)) {
      bodies.push(match[2]);
    }
    match = pattern.exec(code);
  }
  return bodies;
}

test("AC-HIG-1：全 CSS の font-size と --fs-* に 12px 未満の数字が無い（clamp の最小値を含む）。本文 --fs-body は 17px で、画面幅で小さくならない", function () {
  ALL_CSS.forEach(function (file) {
    findDeclarations(file.code, /^font-size$|^--fs-/).forEach(function (declaration) {
      const numbers = declaration.value.match(/\d*\.?\d+px/g) || [];
      numbers.forEach(function (text) {
        assert.ok(parseFloat(text) >= MIN_FONT_PX, file.fileName + "：" + declaration.name + ":" + declaration.value + " に " + MIN_FONT_PX + "px 未満があります");
      });
    });
  });
  const tokens = ALL_CSS.find(function (file) { return file.fileName === "tokens.css"; });
  assert.match(tokens.code, /--fs-body:17px;/, "本文は固定の 17px（clamp にしない）");
  // 日記の本文の大きさも、本文の変数（17px）を使い、clamp で小さくしない
  const variables = ALL_CSS.find(function (file) { return file.fileName === "variables.css"; });
  assert.match(variables.code, /--fs-diary-body:var\(--fs-body\);/);
  assert.match(variables.code, /--fs-diary-story:var\(--fs-body\);/);
});

test("AC-HIG-2：全 CSS の font-weight が 400・600・800（または var(--fw-*)）だけ。300 以下・700・500・normal・bold・lighter が無い", function () {
  let counted = 0;
  ALL_CSS.forEach(function (file) {
    findDeclarations(file.code, /weight$/).forEach(function (declaration) {
      counted += 1;
      const value = declaration.value;
      const isVariable = /^var\(--fw-(body|strong|head)\)$/.test(value);
      assert.ok(isVariable || ALLOWED_WEIGHTS.includes(value), file.fileName + "：" + declaration.name + ":" + value + " は使えません");
    });
  });
  assert.ok(counted > 20, "太さの指定を読めていません");
});

test("AC-HIG-5：全 CSS に body.theme- が無い。今日の色は「今日の1枚」のカード（.today.theme-N）の中だけ。JS は body に theme- を付けない", function () {
  ALL_CSS.forEach(function (file) {
    assert.ok(!/body\.theme-/.test(file.code), file.fileName + " に body.theme- があります");
  });
  const today = ALL_CSS.find(function (file) { return file.fileName === "home_today.css"; });
  [0, 1, 2, 3, 4].forEach(function (number) {
    assert.ok(today.code.includes(".today.theme-" + number + "{"), "theme-" + number + " がカードにありません");
  });
  ["main.js", "main_en.js"].forEach(function (name) {
    const code = fs.readFileSync(path.join(PORTAL_FOLDER, "js", name), "utf8");
    assert.ok(!/document\.body\.classList\.add\(\s*"theme-/.test(code), name + " が body に theme- を付けています");
    assert.ok(/getElementById\("today"\)\.classList\.add\("theme-"/.test(code), name + " がカードに theme- を付けていません");
  });
  // 今日の色（--today）を使ってよいのは、カードの影・色の丸・「明日は〜」の帯だけ
  ALL_CSS.forEach(function (file) {
    if (file.fileName === "tokens.css" || file.fileName === "home_today.css") {
      return;
    }
    assert.ok(!/var\(--today/.test(file.code), file.fileName + " が今日の色を使っています");
  });
});

test("AC-HIG-9：上のバーは共通の css/site_bar.css で作り、position:sticky。box-sizing:border-box と固定の height と上の切り欠きの余白を同時に使わない", function () {
  const bar = ALL_CSS.find(function (file) { return file.fileName === "site_bar.css"; });
  const rules = findRuleBodies(bar.code, ".bar");
  assert.strictEqual(rules.length, 1);
  assert.match(rules[0], /position:sticky/);
  assert.ok(!/(^|;)\s*height\s*:/.test(rules[0]), "バーに固定の height があります");
  assert.match(rules[0], /min-height:calc\(var\(--bar-h\) \+ var\(--sa-t\)\)/, "高さは中身52px＋切り欠きの最小の高さ");
  assert.match(rules[0], /padding:var\(--sa-t\) var\(--pad-r\) 0 var\(--pad-l\)/);
  // ほかの CSS はバーの形を持たない（二重の定義と、固定バーの古い形をなくす）
  ALL_CSS.forEach(function (file) {
    if (file.fileName !== "site_bar.css") {
      assert.strictEqual(findRuleBodies(file.code, ".bar").length, 0, file.fileName + " に .bar の定義があります");
    }
    assert.ok(!/position:fixed;[^}]*top:0/.test(file.code) || file.fileName === "home_motion.css", file.fileName);
  });
});

test("AC-HIG-10：切り欠きの変数 --sa-t・--sa-r・--sa-b・--sa-l を通して使い、env(safe-area-inset-*) を直接使うのは tokens.css だけ。注意書きの下は --sa-b、左右は --pad-l/--pad-r", function () {
  ALL_CSS.forEach(function (file) {
    if (file.fileName !== "tokens.css") {
      assert.ok(!/env\(safe-area-inset/.test(file.code), file.fileName + " が env(safe-area-inset-*) を直接使っています");
    }
  });
  const tokens = ALL_CSS.find(function (file) { return file.fileName === "tokens.css"; });
  assert.match(tokens.code, /--pad-l:max\(var\(--gutter\),var\(--sa-l\)\)/);
  assert.match(tokens.code, /--pad-r:max\(var\(--gutter\),var\(--sa-r\)\)/);
  ["home_note.css", "style.css"].forEach(function (name) {
    const file = ALL_CSS.find(function (item) { return item.fileName === name; });
    assert.match(file.code, /var\(--sa-b\)/, name + " の注意書きの下に --sa-b がありません");
  });
  // 左右の余白は var(--gutter) を直接使わない（切り欠きの幅を見るため）。tokens.css と、1つの規則の「負の余白」の計算だけは別
  ALL_CSS.forEach(function (file) {
    if (file.fileName !== "tokens.css") {
      assert.ok(!/var\(--gutter\)/.test(file.code), file.fileName + " が var(--gutter) を直接使っています");
    }
  });
});

test("AC-HIG-15：ボタンの高さは var(--btn-lg)・var(--btn-md)・var(--tap) の3つだけ。押せる物の枠は --control で、--line を使わない", function () {
  const buttons = ALL_CSS.find(function (file) { return file.fileName === "buttons.css"; }).code;
  assert.match(findRuleBodies(buttons, ".btn")[0], /min-height:var\(--btn-md\)/);
  assert.match(findRuleBodies(buttons, ".btn-main")[0], /min-height:var\(--btn-lg\)/);
  assert.match(findRuleBodies(buttons, ".btn-line")[0], /min-height:var\(--btn-lg\)/);
  assert.match(findRuleBodies(buttons, ".pill")[0], /min-height:var\(--tap\)/);
  // 押せる物の規則に、固定の px の高さ（52・58・50 など）が無い
  const clickable = [".btn", ".btn-main", ".btn-line", ".btn-sub", ".pill", ".bar-link", ".tb-btn", ".text-link"];
  ALL_CSS.forEach(function (file) {
    clickable.forEach(function (selector) {
      findRuleBodies(file.code, selector).forEach(function (body) {
        assert.ok(!/(^|;)\s*(min-)?height\s*:\s*\d+px/.test(body), file.fileName + "：" + selector + " に固定の高さがあります");
        assert.ok(!/border[a-z-]*:[^;]*var\(--line\)/.test(body), file.fileName + "：" + selector + " の枠が --line です（--control にする）");
      });
    });
  });
  const tokens = ALL_CSS.find(function (file) { return file.fileName === "tokens.css"; }).code;
  assert.match(tokens, /--btn-lg:56px/);
  assert.match(tokens, /--btn-md:48px/);
  assert.match(tokens, /--tap:44px/);
});

test("AC-HIG-16：バーの中の枠のある物の間は var(--gap-framed)（12px）、並んだ文字リンクの間は var(--gap-plain)（24px）", function () {
  const bar = ALL_CSS.find(function (file) { return file.fileName === "site_bar.css"; }).code;
  assert.match(findRuleBodies(bar, ".bar")[0], /gap:var\(--gap-framed\)/);
  const buttons = ALL_CSS.find(function (file) { return file.fileName === "buttons.css"; }).code;
  assert.match(findRuleBodies(buttons, ".links")[0], /gap:0 var\(--gap-plain\)/);
  const tokens = ALL_CSS.find(function (file) { return file.fileName === "tokens.css"; }).code;
  assert.match(tokens, /--gap-framed:12px/);
  assert.match(tokens, /--gap-plain:24px/);
});

test("AC-HIG-17：日記の道しるべは枠・丸い札・背景・ボタンの形が無く、文字と今の節の下線だけ", function () {
  ["diary_entry.css", "diary_format3.css"].forEach(function (name) {
    const code = ALL_CSS.find(function (file) { return file.fileName === name; }).code;
    findRuleBodies(code, ".d-flow .flow-step").forEach(function (body) {
      assert.ok(!/border-radius|background/.test(body), name + "：道しるべの札に丸み・背景があります");
    });
    findRuleBodies(code, ".d-flow li").forEach(function (body) {
      assert.ok(!/border-radius|background|cursor:\s*pointer/.test(body), name);
    });
  });
  const entry = ALL_CSS.find(function (file) { return file.fileName === "diary_entry.css"; }).code;
  assert.match(findRuleBodies(entry, ".d-flow .flow-step.is-now")[0], /border-bottom-color:var\(--accent\)/);
});

test("AC-HIG-19（12-08 決定で浮き上がりの禁止は取り消し）：古い .reveal・reveal_motion.js を戻していない。顔を押しても大きくならず、拡大はホームの大きなアバター1つだけ", function () {
  ALL_CSS.forEach(function (file) {
    assert.ok(!/\.reveal|\.off\b/.test(file.code), file.fileName + " に浮き上がりの規則があります");
    if (file.fileName === "home_motion.css") {
      // 12-08 決定：拡大してよいのは、ホームの大きなアバター（.showcase figure）の1つだけ
      const scaled = file.code.split("\n").filter(function (line) { return /scale\(/.test(line); });
      assert.strictEqual(scaled.length, 1);
      assert.ok(scaled[0].startsWith(".showcase figure{"));
      return;
    }
    assert.ok(!/scale\(/.test(file.code), file.fileName + " に拡大の動きがあります");
  });
  assert.ok(!fs.existsSync(path.join(PORTAL_FOLDER, "js", "reveal_motion.js")));
});

test("AC-HIG-20：motion.css が全ページ共通で、動きを減らす設定では animation・transition・なめらかなスクロールを全部止める。smooth は動きを減らさない設定の中だけ", function () {
  const motion = ALL_CSS.find(function (file) { return file.fileName === "motion.css"; }).code;
  assert.match(motion, /@media \(prefers-reduced-motion:reduce\)\{[^@]*animation:none !important;transition:none !important;scroll-behavior:auto !important/);
  assert.match(motion, /\.confetti\{display:none\}/);
  ALL_CSS.forEach(function (file) {
    const smooth = file.code.match(/scroll-behavior:\s*smooth/g) || [];
    if (smooth.length > 0) {
      assert.strictEqual(file.fileName, "motion.css", file.fileName + " に smooth があります");
      assert.ok(/@media \(prefers-reduced-motion:no-preference\)\{\s*html\{scroll-behavior:smooth\}/.test(file.code));
    }
    assert.ok(!/infinite/.test(file.code) || file.fileName === "home_diary.css", file.fileName + " に勝手に動き続ける指定があります");
  });
  // 残す動きは「読み込み中の光」だけが無限（home_diary.css の .skel。ホームを開いて勝手に動くのは、日記を読み込んでいる間だけ）
  const diary = ALL_CSS.find(function (file) { return file.fileName === "home_diary.css"; }).code;
  assert.strictEqual((diary.match(/infinite/g) || []).length, 1);
  assert.ok(diary.includes(".skel{"));
});

test("AC-HIG-23：CSS が外部（url( と @import）を読み込まない。字はシステムの字（font-face を使わない）", function () {
  ALL_CSS.forEach(function (file) {
    assert.ok(!/url\(|@import|@font-face/.test(file.code), file.fileName);
  });
  const tokens = ALL_CSS.find(function (file) { return file.fileName === "tokens.css"; }).code;
  assert.match(tokens, /--font:-apple-system,system-ui,/);
});
