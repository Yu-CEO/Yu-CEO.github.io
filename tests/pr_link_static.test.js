/*
 * pr_link_static.test.js：紹介枠（PR）まわりのファイル・HTML・CSS の決まりごとの自動テスト
 * 受け入れ基準：AC-16（広告っぽい class 名を使わない）、AC-17（スマホ幅360pxで崩れない作り）、AC-18（「おすすめ」がない）、
 *   ページへの読み込み順（検査 → 表示 → 流れ）、日記1件のページだけに置くこと
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const PORTAL_FOLDER = path.join(__dirname, "..");
const ENTRY_HTML = fs.readFileSync(path.join(PORTAL_FOLDER, "diary", "entry.html"), "utf8");
const PR_CSS = fs.readFileSync(path.join(PORTAL_FOLDER, "css", "pr_link.css"), "utf8");
const PR_JS_FILES = ["asp_tag.js", "asp_tag_place.js", "pr_link_data.js", "pr_link_validate.js", "pr_link_click.js", "pr_link_view.js"];

/**
 * HTML の <script src> の場所を、書いてある順に返す。
 * @param {string} html HTMLの文字
 * @returns {string[]} src の一覧
 */
function readScriptSources(html) {
  return (html.match(/<script src="[^"]*"/g) || []).map(function (tag) {
    return tag.slice('<script src="'.length, -1);
  });
}

test("日記1件のページは、紹介枠のJSを、検査 → 表示 → 流れ（diary_entry_main.js）の順で読み込み、計測のJSより前に置く", function () {
  const sources = readScriptSources(ENTRY_HTML);
  const positions = PR_JS_FILES.map(function (fileName) {
    return sources.indexOf("../js/" + fileName);
  });
  positions.forEach(function (position, index) {
    assert.ok(position >= 0, PR_JS_FILES[index] + " が読み込まれていません");
  });
  const at = function (fileName) { return positions[PR_JS_FILES.indexOf(fileName)]; };
  assert.ok(at("asp_tag.js") < at("pr_link_validate.js") && at("pr_link_data.js") < at("pr_link_validate.js"), "検査は、タグの検査・データのあとに読み込みます");
  assert.ok(at("asp_tag.js") < at("asp_tag_place.js"), "タグを置く処理は、タグの検査のあとに読み込みます");
  assert.ok(at("pr_link_validate.js") < at("pr_link_view.js") && at("pr_link_click.js") < at("pr_link_view.js") && at("asp_tag_place.js") < at("pr_link_view.js"),
    "表示（pr_link_view.js）は、検査・計測・タグを置く処理のあとに読み込みます");
  assert.ok(at("pr_link_view.js") < sources.indexOf("../js/diary_entry_main.js"), "紹介枠は diary_entry_main.js より前に読み込みます");
  assert.ok(at("pr_link_view.js") < sources.indexOf("../js/analytics_path.js"));
  assert.ok(ENTRY_HTML.includes('href="../css/pr_link.css"'));
});

test("紹介枠は日記1件のページだけ。日記の一覧・問い合わせには読み込まない（入口は道具箱が asp_tag.js だけ使う）", function () {
  ["diary/index.html", "contact.html"].forEach(function (fileName) {
    const html = fs.readFileSync(path.join(PORTAL_FOLDER, fileName), "utf8");
    assert.ok(!html.includes("pr_link"), fileName + " に紹介枠のファイルがあります");
    assert.ok(!html.includes("asp_tag"), fileName + " にタグのファイルがあります");
  });
  const index = fs.readFileSync(path.join(PORTAL_FOLDER, "index.html"), "utf8");
  assert.ok(!index.includes("pr_link"));
  const sources = readScriptSources(index);
  assert.ok(sources.indexOf("js/asp_tag.js") >= 0 && sources.indexOf("js/asp_tag.js") < sources.indexOf("js/toolbox_validate.js"));
});

test("AC-16：紹介枠の CSS の class に ad・ads・banner・sponsor などの言葉を使っていない", function () {
  const classNames = PR_CSS.match(/\.[a-zA-Z][\w-]*/g) || [];
  assert.ok(classNames.length > 0);
  classNames.forEach(function (name) {
    name.slice(1).split("-").forEach(function (word) {
      assert.ok(!["ad", "ads", "adv", "banner", "sponsor"].includes(word.toLowerCase()), "広告っぽい名前があります：" + name);
    });
  });
});

test("AC-17：スマホ幅360pxで崩れない作り（幅は画面の幅から左右の余白を引いた値まで・長い文字は折り返す・リンクの高さは44px以上）", function () {
  assert.ok(/\.d-used\{[^}]*width:calc\(100% - var\(--pad-l\) - var\(--pad-r\)\)/.test(PR_CSS));
  assert.ok(/\.d-used\{[^}]*max-width:var\(--used-max\)/.test(PR_CSS));
  assert.ok(/\.d-used-name\{[^}]*overflow-wrap:anywhere/.test(PR_CSS));
  assert.ok(/\.d-used-note\{[^}]*overflow-wrap:anywhere/.test(PR_CSS));
  const variables = fs.readFileSync(path.join(PORTAL_FOLDER, "css", "variables.css"), "utf8");
  // 高さは標準のボタン（--btn-md＝48px）の参照。tokens.css 側で44px以上を確かめている（hig_tokens.test.js）
  assert.ok(variables.includes("--used-link-height:var(--btn-md);"), "リンクの高さが --btn-md の参照ではありません");
  // CSP のため、HTML・JS に style 属性を書かない（枠の見た目は CSS だけで整える）
  PR_JS_FILES.forEach(function (fileName) {
    const code = fs.readFileSync(path.join(PORTAL_FOLDER, "js", fileName), "utf8");
    assert.ok(!/\.style\b/.test(code), fileName + " で style を直接触っています");
  });
});

test("AC-18：紹介枠のJS・CSS・データに「おすすめ」を使っていない（禁止語の一覧の定義を除く）", function () {
  PR_JS_FILES.concat(["../css/pr_link.css"]).forEach(function (fileName) {
    const filePath = fileName.startsWith("..") ? path.join(PORTAL_FOLDER, "css", "pr_link.css") : path.join(PORTAL_FOLDER, "js", fileName);
    const lines = fs.readFileSync(filePath, "utf8").split("\n").filter(function (line) {
      return !line.includes("BANNED_WORDS") && !line.trim().startsWith("*") && !line.trim().startsWith("//");
    });
    assert.ok(!lines.join("\n").includes("おすすめ"), fileName + " に「おすすめ」があります");
  });
});

test("日記のページの注意書きに、紹介リンクが押されたときの計測（短い名前だけ）の説明がある", function () {
  assert.ok(ENTRY_HTML.includes("紹介リンク（PR）が押されたときは、どのリンクかを表す短い名前だけも数えます"));
});
