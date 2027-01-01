/* talk_items.test.js：ホームの「この商品、話のネタになります。」（Amazon の紹介リンク）の決まりのテスト */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const start = html.indexOf('<section class="scene" id="talk-items"');
const section = html.slice(start, html.indexOf("</section>", start));
const cards = section.match(/<li class="tk-card">[\s\S]*?<\/li>/g);

test("PR の表示と、Amazon の決まりの文がある", function () {
  assert.ok(section.includes("この区画には広告（PR）を含みます"));
  assert.ok(section.includes("Amazonのアソシエイトとして、Yuは適格販売により収入を得ています。"));
});

test("どの商品にも、広告と分かるリンクが1つと、出典が1つある", function () {
  cards.forEach(function (card) {
    assert.match(card, /href="https:\/\/www\.amazon\.co\.jp\/dp\/[0-9A-Z]{10}\?(?:[^"]*&amp;)?tag=yuceo-22(?:&amp;[^"]*)?" target="_blank" rel="sponsored noopener"><span class="tb-pr">PR<\/span>/);
    assert.strictEqual((card.match(/出典：/g) || []).length, 1);
  });
});

test("おすすめ・順位・値段・写真を載せない", function () {
  const text = section.replace(/<[^>]+>/g, "");
  ["おすすめ", "使っています", "ランキング", "1位", "円", "★"].forEach(function (word) { assert.ok(!text.includes(word), word); });
  assert.ok(!section.includes("<img"));
});
