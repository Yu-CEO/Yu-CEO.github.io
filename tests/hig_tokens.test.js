/*
 * hig_tokens.test.js：css/tokens.css（全ページの決まりの数字）の確認（requirements_hig.md の AC-HIG-4）
 * 4章の変数が、明るい画面と @media (prefers-color-scheme:dark) の両方にあり、
 * 色の組み合わせのコントラスト（明るさの差）が基準（文字 4.5:1・部品の輪郭 3:1）を満たすことを、値を読んで計算して確かめる。
 * 実行方法：portal フォルダで `node --test`
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { CSS_FOLDER, stripComments } = require("./helpers/css_scan.js");

const TOKENS_CSS = stripComments(fs.readFileSync(path.join(CSS_FOLDER, "tokens.css"), "utf8"));
// 文字の最低のコントラスト（WCAG AA の通常の文字）と、押せる物の枠・部品の輪郭の最低
const TEXT_CONTRAST = 4.5;
const PART_CONTRAST = 3;
// 明るい画面とダークの両方に値がなければならない色の変数（ダークは明るい画面と同じ値でもよいものを除く）
const REQUIRED_COLORS = ["--bg", "--surface", "--surface-2", "--text", "--text-2", "--line", "--control", "--accent", "--on-accent", "--accent-soft", "--night", "--line-green", "--focus", "--paper-art"];
// ダークで必ず値を変える変数（地・文字・差し色など）
const MUST_DIFFER_IN_DARK = ["--bg", "--surface", "--surface-2", "--text", "--text-2", "--line", "--control", "--accent", "--on-accent", "--accent-soft", "--night"];

/**
 * CSS の中の { } の釣り合う範囲を取り出す。
 * @param {string} code CSS
 * @param {number} openIndex 最初の { の位置
 * @returns {string} { } の中身
 */
function readBlock(code, openIndex) {
  let depth = 0;
  for (let index = openIndex; index < code.length; index += 1) {
    if (code[index] === "{") {
      depth += 1;
    } else if (code[index] === "}") {
      depth -= 1;
      if (depth === 0) {
        return code.slice(openIndex + 1, index);
      }
    }
  }
  return "";
}

/**
 * 「--name:#hex」の変数を全部取り出す。
 * @param {string} block CSS の一部
 * @returns {Object<string,string>} 変数名 → 値
 */
function readVariables(block) {
  const variables = {};
  const pattern = /(--[a-z0-9-]+)\s*:\s*([^;]+);/g;
  let match = pattern.exec(block);
  while (match !== null) {
    variables[match[1]] = match[2].trim();
    match = pattern.exec(block);
  }
  return variables;
}

const LIGHT = readVariables(readBlock(TOKENS_CSS, TOKENS_CSS.indexOf(":root{")));
const DARK_MEDIA_START = TOKENS_CSS.indexOf("@media (prefers-color-scheme:dark)");
const DARK_OVERRIDES = readVariables(readBlock(TOKENS_CSS, DARK_MEDIA_START + TOKENS_CSS.slice(DARK_MEDIA_START).indexOf("{")));
const DARK = Object.assign({}, LIGHT, DARK_OVERRIDES);

/**
 * #rrggbb を、明るさの計算に使う相対輝度（0〜1）にする。
 * @param {string} hex 例 "#17142b"
 * @returns {number} 相対輝度
 */
function luminance(hex) {
  const channels = [1, 3, 5].map(function (start) {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    if (value <= 0.03928) {
      return value / 12.92;
    }
    return Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * 2色のコントラスト比（1〜21）を返す。
 * @param {string} foreground 前の色（#rrggbb）
 * @param {string} background 地の色（#rrggbb）
 * @returns {number} 比
 * @example contrast("#000000", "#ffffff") // 21
 */
function contrast(foreground, background) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

test("AC-HIG-4：4章の色の変数が、明るい画面にすべてある。ダークで値を変える物は @media (prefers-color-scheme:dark) にもある", function () {
  REQUIRED_COLORS.forEach(function (name) {
    assert.ok(/^#[0-9a-f]{6}$/i.test(LIGHT[name] || ""), name + " が明るい画面にありません");
  });
  MUST_DIFFER_IN_DARK.forEach(function (name) {
    assert.ok(DARK_OVERRIDES[name], name + " がダークにありません");
    assert.notStrictEqual(DARK_OVERRIDES[name], LIGHT[name], name + " がダークで同じ値です");
  });
  assert.strictEqual(DARK_OVERRIDES["--bg"], "#14112a", "ダークの地は #14112a");
  assert.strictEqual(LIGHT["--accent"], "#a83a06");
  assert.strictEqual(DARK["--accent"], "#ffab73");
  assert.strictEqual(LIGHT["--line-green"], "#00743a");
  assert.strictEqual(LIGHT["--focus"], "#2f6fed");
  assert.strictEqual(LIGHT["--paper-art"], "#fbf8f1");
  assert.strictEqual(DARK["--paper-art"], "#fbf8f1", "塗り絵の紙はダークでも明るいまま");
  ["--today-0", "--today-1", "--today-2", "--today-3", "--today-4"].forEach(function (name) {
    assert.ok(LIGHT[name], name);
  });
});

[["明るい画面", LIGHT], ["ダーク", DARK]].forEach(function (mode) {
  const label = mode[0];
  const colors = mode[1];
  test("AC-HIG-4（" + label + "）：文字・説明文・差し色・主役ボタンの文字が 4.5:1 以上、押せる物の枠が 3:1 以上", function () {
    const checks = [
      ["--text", "--bg", TEXT_CONTRAST],
      ["--text", "--surface", TEXT_CONTRAST],
      ["--text-2", "--bg", TEXT_CONTRAST],
      ["--text-2", "--surface", TEXT_CONTRAST],
      ["--text-2", "--surface-2", TEXT_CONTRAST],
      ["--accent", "--bg", TEXT_CONTRAST],
      ["--accent", "--surface", TEXT_CONTRAST],
      ["--on-accent", "--accent", TEXT_CONTRAST],
      ["--control", "--bg", PART_CONTRAST],
      ["--control", "--surface", PART_CONTRAST],
      ["--night-text", "--night", TEXT_CONTRAST],
      ["--night-sub", "--night", TEXT_CONTRAST],
      ["--night-accent", "--night", TEXT_CONTRAST]
    ];
    checks.forEach(function (check) {
      const ratio = contrast(colors[check[0]], colors[check[1]]);
      assert.ok(ratio >= check[2], label + "：" + check[0] + " / " + check[1] + " が " + ratio.toFixed(2) + ":1（基準 " + check[2] + ":1）");
    });
    const lineGreen = contrast("#ffffff", colors["--line-green"]);
    assert.ok(lineGreen >= TEXT_CONTRAST, "白 / --line-green が " + lineGreen.toFixed(2) + ":1");
  });
});

test("AC-HIG-4：文字の大きさ・太さ・余白・ボタンの高さ・切り欠きの変数が決まりの値で定義されている", function () {
  assert.strictEqual(LIGHT["--fs-body"], "17px");
  assert.strictEqual(LIGHT["--fs-cap"], "12px");
  assert.strictEqual(LIGHT["--fs-title2"], "22px");
  assert.strictEqual(LIGHT["--fs-title3"], "20px");
  assert.strictEqual(LIGHT["--fs-sub"], "15px");
  assert.strictEqual(LIGHT["--fs-foot"], "13px");
  assert.deepStrictEqual([LIGHT["--fw-body"], LIGHT["--fw-strong"], LIGHT["--fw-head"]], ["400", "600", "800"]);
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7].map(function (n) { return LIGHT["--sp-" + n]; }), ["4px", "8px", "12px", "16px", "24px", "32px", "48px"]);
  assert.deepStrictEqual([LIGHT["--btn-lg"], LIGHT["--btn-md"], LIGHT["--tap"]], ["56px", "48px", "44px"]);
  assert.strictEqual(LIGHT["--gap-framed"], "12px");
  assert.strictEqual(LIGHT["--gap-plain"], "24px");
  assert.strictEqual(LIGHT["--max"], "640px");
  assert.strictEqual(LIGHT["--max-wide"], "1120px");
  ["t", "r", "b", "l"].forEach(function (side) {
    assert.ok(LIGHT["--sa-" + side].startsWith("env(safe-area-inset-"), "--sa-" + side + " は env(safe-area-inset-*) が初期値");
  });
});

test("AC-HIG-4 の計算の確かめ：白と黒は 21:1、同じ色は 1:1", function () {
  assert.ok(Math.abs(contrast("#ffffff", "#000000") - 21) < 0.01);
  assert.ok(Math.abs(contrast("#a83a06", "#a83a06") - 1) < 0.01);
});
