/*
 * home_launch.test.js：ホームの最初の1画面（道具11個と日記）を確かめるテスト
 * 公開中・試作の道具がすべて載っているか、日本語版と英語版の並びが同じか、LINE・TikTok の URL が設定と同じか、リンク先が実在するかを見る。
 * 画面に収まること（スクロールなし）は、ブラウザで測って確かめる。
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { TOOLS_DATA } = require("../js/tools_data.js");

const ROOT = path.join(__dirname, "..");
const SITE = "https://yu-ceo.pages.dev/";

// 1画面の部分だけを取り出す
function readLaunch(file) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  const start = html.indexOf('<section class="launch"');
  assert.ok(start > 0 && start < html.indexOf('<nav class="bar"'), file + "：上のバーより前にある");
  return html.slice(start, html.indexOf("</section>", start));
}

// アイコンのリンク先を、サイトの中の場所（例 "nurie/"）にそろえて並べる
function readTargets(file) {
  const links = readLaunch(file).match(/<li><a href="[^"]+"/g);
  return links.map(function (tag) {
    return tag.slice(13, -1).replace(SITE, "").replace(/^\.\.\//, "");
  });
}

test("最初の1画面：道具の一覧の全部と日記が、1つずつ載っている", function () {
  const targets = readTargets("index.html");
  const expected = TOOLS_DATA.map(function (tool) { return tool.url.replace(SITE, ""); }).concat("diary/");
  assert.deepStrictEqual(targets.slice().sort(), expected.sort());
});

test("最初の1画面：見た目のファイル（css/home_launch.css）を日英とも読み込んでいる", function () {
  [["index.html", "css/"], ["en/index.html", "../css/"]].forEach(function (pair) {
    const html = fs.readFileSync(path.join(ROOT, pair[0]), "utf8");
    assert.ok(html.includes('<link rel="stylesheet" href="' + pair[1] + 'home_launch.css">'), pair[0]);
  });
});

test("最初の1画面：「道具が11個」の数が、一覧の数と同じ", function () {
  assert.ok(readLaunch("index.html").includes("無料の道具が" + TOOLS_DATA.length + "個"));
  assert.ok(readLaunch("en/index.html").includes(TOOLS_DATA.length + " free tools"));
});

test("最初の1画面：英語版は日本語版と同じ道具が同じ順に並ぶ", function () {
  assert.deepStrictEqual(readTargets("en/index.html"), readTargets("index.html"));
});

test("最初の1画面：同じサイトの中のリンク先が実在する", function () {
  readTargets("index.html").forEach(function (target) {
    // 別のリポジトリの道具は、前の住所（github.io）に残っている
    const isOtherRepository = target.startsWith("https://yu-ceo.github.io/");
    assert.ok(isOtherRepository || fs.existsSync(path.join(ROOT, target, "index.html")), target);
  });
});

test("最初の1画面：LINE と TikTok の URL が site_config.js と同じ", function () {
  const config = fs.readFileSync(path.join(ROOT, "js/site_config.js"), "utf8");
  const urls = readLaunch("index.html").match(/https:\/\/(line\.me|www\.tiktok\.com)[^"]+/g);
  assert.strictEqual(urls.length, 2);
  urls.forEach(function (url) { assert.ok(config.includes('"' + url + '"'), url); });
});

test("最初の1画面：動きのファイル（js/home_launch.js）を日英とも読み込んでいる", function () {
  [["index.html", "js/"], ["en/index.html", "../js/"]].forEach(function (pair) {
    const html = fs.readFileSync(path.join(ROOT, pair[0]), "utf8");
    assert.ok(html.includes('<script src="' + pair[1] + 'home_launch.js" defer></script>'), pair[0]);
  });
});

test("最初の1画面：大きい所に出す画像・地の色・説明が、全部のアイコンにある", function () {
  ["index.html", "en/index.html"].forEach(function (file) {
    const icons = readLaunch(file).match(/<li><a [^>]+>/g);
    icons.forEach(function (icon) {
      const image = icon.match(/data-img="([^"]+)"/)[1];
      assert.ok(fs.existsSync(path.join(ROOT, path.dirname(file), image)), file + "：" + image);
      assert.match(icon, /data-bg="#[0-9a-f]{6}"/);
      assert.match(icon, /data-note="[^"]+"/);
    });
  });
});

test("最初の1画面：最初に大きく出ている道具と、最初のアイコンの行き先が同じ", function () {
  ["index.html", "en/index.html"].forEach(function (file) {
    const launch = readLaunch(file);
    const first = launch.match(/<li><a href="([^"]+)"/)[1];
    assert.strictEqual(launch.match(/id="lz-open" href="([^"]+)"/)[1], first);
    assert.strictEqual((launch.match(/aria-current="true"/g) || []).length, 1);
  });
});
