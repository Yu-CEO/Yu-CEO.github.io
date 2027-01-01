/*
 * home_sushi.test.js：新しいホーム（寿司のデザイン）のテスト。リンク先と絵が実在すること、前のホームの場所へのリンクが dougu.html で生きることを確かめる
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const ROOT = path.join(__dirname, "..");
const read = function (file) { return fs.readFileSync(path.join(ROOT, file), "utf8"); };

["index.html", "yu.html"].forEach(function (file) {
  test(file + "：同じサイトの中のリンク先と絵が、全部ある", function () {
    Array.from(read(file).matchAll(/(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)).map(function (match) { return match[1]; })
      .filter(function (link) { return !/^https?:/.test(link); })
      .forEach(function (link) {
        const target = path.join(ROOT, link.endsWith("/") ? link + "index.html" : link);
        assert.ok(fs.existsSync(target), link);
      });
  });
});

test("ホーム：ひな形の印が残っていない・1分動画が5つ・見出しは1つ", function () {
  const html = read("index.html");
  assert.ok(!html.includes("{{"));
  assert.strictEqual((html.match(/class="dish /g) || []).length, 5);
  assert.strictEqual((html.match(/<h1>/g) || []).length, 1);
});

test("前のホームの場所（#today など）は、dougu.html に残っている", function () {
  const places = JSON.parse(read("js/home_forward.js").match(/MOVED_HOME_PLACES = (\[[^\]]+\])/)[1]);
  const moved = read("dougu.html");
  const home = read("index.html");
  places.forEach(function (place) {
    assert.ok(moved.includes('id="' + place + '"'), place);
    assert.ok(!home.includes('id="' + place + '"'), place);
  });
});
