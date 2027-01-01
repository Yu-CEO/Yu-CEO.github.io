/* talk_items.test.js：ホームの「この商品、話のネタになります。」（Amazon の紹介リンク）の決まりのテスト */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const start = html.indexOf('<section class="scene" id="talk-items"');
const section = html.slice(start, html.indexOf("</section>", start));
const cards = section.match(/<li class="tk-card" data-link-name="home-[a-z-]+">[\s\S]*?<\/li>/g);

test("PR の表示と、Amazon の決まりの文がある", function () {
  assert.ok(section.includes("この区画には広告（PR）を含みます"));
  // PR の印は、商品より前に1回だけ出す
  assert.ok(section.indexOf('class="tb-pr"') < section.indexOf("tk-card"));
  assert.ok(section.includes("Amazonのアソシエイトとして、Yuは適格販売により収入を得ています。"));
});

test("どの商品にも、Amazon へのリンクが1つと、出典が1つある", function () {
  cards.forEach(function (card) {
    assert.match(card, /href="https:\/\/www\.amazon\.co\.jp\/dp\/[0-9A-Z]{10}\?(?:[^"]*&amp;)?tag=yuceo-22(?:&amp;[^"]*)?" target="_blank" rel="sponsored noopener">Amazonで見る/);
    assert.strictEqual((card.match(/出典：/g) || []).length, 1);
  });
});

test("おすすめ・順位・値段・写真を載せない", function () {
  const text = section.replace(/<[^>]+>/g, "");
  ["おすすめ", "使っています", "ランキング", "1位", "円", "★"].forEach(function (word) { assert.ok(!text.includes(word), word); });
  assert.ok(!section.includes("<img"));
});

test("最初の画面のすぐ次にあり、1画面目には広告を置かない", function () {
  assert.ok(html.indexOf('id="top"') < start && start < html.indexOf('id="today-scene"'));
  const launch = html.slice(html.indexOf('<section class="launch"'), html.indexOf('<nav class="bar"'));
  assert.ok(!launch.includes("amazon"));
});
