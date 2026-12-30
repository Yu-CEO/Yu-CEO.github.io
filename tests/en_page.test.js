/*
 * en_page.test.js：英語版の入口（en/index.html）の約束を、文字として読んで確かめるテスト
 * 仕様 requirements_trust.md の AC-16（英語だけの画面）、AC-18・AC-20（切り替えと lang・hreflang・canonical）、
 * AC-21（日本語だけの行き先に「(Japanese)」）、AC-23（注意書きの英訳・広告なし）、AC-26（CSP・外部を読み込まない・計測）、
 * AC-29・AC-30（書いてはいけない言葉・国名なし）。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const PORTAL_FOLDER = path.join(__dirname, "..");
const EN_HTML = fs.readFileSync(path.join(PORTAL_FOLDER, "en", "index.html"), "utf8");
const JA_HTML = fs.readFileSync(path.join(PORTAL_FOLDER, "index.html"), "utf8");
const CSP_META = /<meta http-equiv="Content-Security-Policy"[^>]*>/;
// 英語版の画面の文に使う JS のデータ（英語の表・発言の英訳）
const ENGLISH_JS_FILES = ["paint_text_en.js", "paint_names_en.js", "officer_quotes_en.js", "main_en.js"];
// 日本語の文字（ひらがな・カタカナ・漢字・全角の記号）
const JAPANESE_CHARACTERS = /[\u3000-\u9fff\uff00-\uffef]/;

/**
 * 画面に見える文字だけを取り出す（コメント・script・タグを除く）。
 * @param {string} html HTML の文字
 * @returns {string} 見える文字
 */
function visibleText(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, "");
}

test("AC-20：英語版は lang=en で、canonical は英語版自身。alternate は ja・en・x-default の3つで、x-default は日本語版", function () {
  assert.ok(EN_HTML.includes('<html lang="en">'));
  assert.ok(EN_HTML.includes('<link rel="canonical" href="https://yu-ceo.github.io/en/">'));
  assert.ok(EN_HTML.includes('<link rel="alternate" hreflang="ja" href="https://yu-ceo.github.io/">'));
  assert.ok(EN_HTML.includes('<link rel="alternate" hreflang="en" href="https://yu-ceo.github.io/en/">'));
  assert.ok(EN_HTML.includes('<link rel="alternate" hreflang="x-default" href="https://yu-ceo.github.io/">'));
});

test("AC-18：英語版の上の帯の「日本語」は日本語版（../）へのリンクで、hreflang と lang がついている", function () {
  assert.ok(EN_HTML.includes('<a class="bar-link bar-lang" href="../" hreflang="ja" lang="ja">日本語</a>'));
});

test("AC-25：共有カード（og:title・og:description・og:url）が英語の文と英語版の URL になっている", function () {
  const meta = {};
  for (const match of EN_HTML.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)">/g)) {
    meta[match[1]] = match[2];
  }
  assert.strictEqual(meta["og:url"], "https://yu-ceo.github.io/en/");
  ["og:title", "og:description", "og:image:alt", "description"].forEach(function (key) {
    assert.ok(meta[key] && !JAPANESE_CHARACTERS.test(meta[key]), key);
  });
  assert.strictEqual(meta["og:locale"], "en_US");
});

test("AC-16：英語版の画面に、日本語の文が残っていない（固有名の Yu と、日本語版へのリンク「日本語」だけ）", function () {
  const text = visibleText(EN_HTML).replace(/日本語/g, "");
  assert.ok(!JAPANESE_CHARACTERS.test(text), "日本語が残っています：" + (text.match(JAPANESE_CHARACTERS) || [])[0]);
  ENGLISH_JS_FILES.forEach(function (name) {
    const code = fs.readFileSync(path.join(PORTAL_FOLDER, "js", name), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const literals = code.match(/"[^"\\]*(?:\\.[^"\\]*)*"/g) || [];
    literals.forEach(function (literal) {
      assert.ok(!JAPANESE_CHARACTERS.test(literal), name + " の文に日本語があります：" + literal);
    });
  });
});

// 2026-12-26 CEO決定：英語版にも無料の道具の一覧を置く（JS を使わず en/index.html に直接書く）。そのため「tool-list」は禁止の言葉から外した
test("AC-16：英語版に置くのは 2-4 の区画と道具の一覧だけ。役員・日記・LINE・道具箱・広告は無い", function () {
  ["officers", "diary-latest", "line-panel", "toolbox", "adsbygoogle", "google-adsense-account", "tb-pr"].forEach(function (word) {
    assert.ok(!EN_HTML.includes(word), word);
  });
  assert.ok(!EN_HTML.includes("adsense_loader.js") && !EN_HTML.includes("toolbox_"));
  assert.ok(!/\bPR\b/.test(visibleText(EN_HTML)));
});

test("AC-21：英語版の、日本語だけのページへのリンク（日記・ぬりえシアター）は、リンクの文字に「(Japanese)」が入っている", function () {
  const links = Array.from(EN_HTML.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g));
  const japaneseOnly = links.filter(function (match) {
    // 印刷できる塗り絵（print.html?lang=en）は英語の画面があるので除く
    if (/lang=en/.test(match[1])) return false;
    // 日本語版へ切り替えるリンク（文字は「日本語」だけ）は除く。最初の1画面と上の帯の2か所にある
    if (match[2] === "日本語") return false;
    return /href="\.\.\/(nurie|diary|contact)/.test(match[1]) || /hreflang="ja"/.test(match[1]) && !/class="bar-link/.test(match[1]);
  });
  assert.ok(japaneseOnly.length >= 1, "ぬりえシアターのリンクがあるはずです");
  japaneseOnly.forEach(function (match) {
    const label = match[2].replace(/<[^>]*>/g, "");
    // 日記へのリンクの文字は JS が入れる（paint_text_en.js の diaryLink）ので、空なら表の文を調べる
    if (label.trim() === "") {
      const { PAINT_TEXT_EN } = require("../js/paint_text_en.js");
      assert.ok(PAINT_TEXT_EN.diaryLink.includes("(Japanese)"));
      return;
    }
    assert.ok(label.includes("(Japanese)"), "「(Japanese)」がありません：" + label);
  });
});

test("AC-23：注意書きは日本語版の「計算ツール」「アクセス解析」の段落の英訳。広告の段落は置かない（決定済み）", function () {
  const footer = EN_HTML.slice(EN_HTML.indexOf("<footer"), EN_HTML.indexOf("</footer>"));
  const paragraphs = footer.match(/<p>[^<]*<\/p>/g);
  assert.strictEqual(paragraphs.length, 2);
  assert.ok(paragraphs[0].includes("The calculators on this site only calculate from the numbers you enter."));
  assert.ok(paragraphs[0].includes("nothing you enter is sent anywhere"));
  assert.ok(paragraphs[1].includes("GoatCounter, and Google Tag Manager / Google Analytics"));
  assert.ok(paragraphs[1].includes('"Do Not Track"'));
  assert.ok(!/AdSense|advertis|personalized ads/i.test(footer));
  assert.ok(JA_HTML.includes("アクセス解析サービス（GoatCounter と、Google タグマネージャー・Google アナリティクス）"));
});

test("AC-26：英語版の CSP は広告用の場所を持たず、持つ場所はすべて日本語版の CSP にもある。外部を読み込む script・link・img が無い", function () {
  const enCsp = EN_HTML.match(CSP_META)[0];
  assert.ok(!/googlesyndication|adtrafficquality|googletagservices|adservice|fundingchoices|a8\.net|moshimo|frame-src/.test(enCsp));
  const jaCsp = JA_HTML.match(CSP_META)[0];
  (enCsp.match(/https:\/\/[^\s;"]+/g) || []).forEach(function (host) {
    assert.ok(jaCsp.includes(host), host);
  });
  const loadTags = EN_HTML.replace(/<!--[\s\S]*?-->/g, "").match(/<(script|link|img)[^>]*>/g);
  loadTags.forEach(function (tag) {
    if (/rel="(canonical|alternate)"/.test(tag)) {
      return;
    }
    assert.ok(!/(src|href)="(https?:)?\/\//.test(tag), tag);
  });
});

test("AC-26：英語版も計測（site_config.js が最初・GTM→path→beacon→main が最後）を読み込み、/en/ は別のページとして数えられる", function () {
  const sources = (EN_HTML.match(/<script src="[^"]*"/g) || []).map(function (tag) {
    return tag.replace('<script src="', "").replace('"', "");
  });
  assert.strictEqual(sources[0], "../js/site_config.js");
  assert.deepStrictEqual(sources.slice(-4), ["../js/gtm_loader.js", "../js/analytics_path.js", "../js/analytics_beacon.js", "../js/analytics_main.js"]);
  // 送るページの場所は location.pathname のまま（"/en/" と "/" は別のページ）
  const { buildPagePath } = require("../js/analytics_path.js");
  assert.strictEqual(buildPagePath("/en/", ""), "/en/");
  assert.notStrictEqual(buildPagePath("/en/", ""), buildPagePath("/", ""));
});

test("AC-29・AC-30：英語版の文に、すすめる言葉・あおる言葉・国名・職種が無い（運営者の説明は an office worker まで）", function () {
  const sentences = [visibleText(EN_HTML)].concat(ENGLISH_JS_FILES.map(function (name) {
    return fs.readFileSync(path.join(PORTAL_FOLDER, "js", name), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  })).join("\n");
  [/recommend/i, /profit/i, /should buy/i, /winner/i, /act now/i, /\blimited\b/i, /free gift/i, /bin Japanb/i, /engineer/i, /\bcar\b|vehicle|automotive/i].forEach(function (pattern) {
    assert.ok(!pattern.test(sentences), String(pattern));
  });
  assert.ok(visibleText(EN_HTML).includes("Run by Yu, an office worker, as a personal project."));
  assert.ok(visibleText(EN_HTML).includes("Yu's picture is an AI-generated avatar"));
});

test("AC-9：英語版に、画面の下の確認用の部品・style 属性が無い", function () {
  assert.ok(!/<[a-z][^>]* style=/.test(EN_HTML));
  assert.ok(!/proto|確認用/.test(EN_HTML));
});

test("英語版の道具の一覧：js/tools_data.js の「公開中」の道具がすべて載り、名前に (Japanese) がつく（2026-12-26）", function () {
  const { TOOLS_DATA } = require("../js/tools_data.js");
  const names = Array.from(EN_HTML.matchAll(/<span class="tl-name">([^<]*)<\/span>/g)).map(function (match) { return match[1]; });
  TOOLS_DATA.filter(function (tool) { return tool.status === "公開中"; }).forEach(function (tool) {
    assert.ok(EN_HTML.includes('href="' + tool.url + '"'), "英語版に載っていません：" + tool.url);
  });
  assert.ok(names.length >= 1);
  names.forEach(function (name) { assert.ok(name.endsWith("(Japanese)"), name); });
});

test("英語版から、印刷できる塗り絵の英語の画面（../nurie/print.html?lang=en）へのリンクがある", function () {
  assert.ok(EN_HTML.includes('href="../nurie/print.html?lang=en"'));
});
