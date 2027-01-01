/* build_redirect.test.js：前の住所から新しい住所へ送るページのテスト */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildRedirectPage, writeRedirects } = require("../tools/build_redirect.js");

test("転送ページは、同じ場所と続き（?date= など）を新しい住所へ渡す", function () {
  const script = buildRedirectPage("diary/").match(/<script>(.*?)<\/script>/)[1];
  let moved = "";
  new Function("location", script)({ pathname: "/diary/entry.html", search: "?date=2026-12-01", hash: "#a", replace: function (url) { moved = url; } });
  assert.strictEqual(moved, "https://yu-ceo.pages.dev/diary/entry.html?date=2026-12-01#a");
  assert.ok(buildRedirectPage("diary/").includes('<a href="https://yu-ceo.pages.dev/diary/">'));
});

test("本物のページと同じ場所に1枚ずつ作り、ほかのファイルは置かない", function () {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "redirect-"));
  fs.mkdirSync(path.join(root, "a/en"), { recursive: true });
  ["a/index.html", "a/404.html", "a/en/index.html", "a/x.js"].forEach(function (file) { fs.writeFileSync(path.join(root, file), "x"); });
  assert.strictEqual(writeRedirects(path.join(root, "a"), path.join(root, "b")), 3);
  assert.ok(fs.readFileSync(path.join(root, "b/en/index.html"), "utf8").includes("https://yu-ceo.pages.dev/en/"));
  assert.ok(!fs.existsSync(path.join(root, "b/x.js")));
  fs.rmSync(root, { recursive: true });
});
