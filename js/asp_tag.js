/*
 * asp_tag.js：ASP（アフィリエイトサービス）の管理画面でもらう「タグ（HTMLの文字）」を、安全に検査して画面に置く
 * 主な関数：parseAspTag（タグの文字を読み取る）、findAspTagProblems（検査して問題点を返す）
 * 検査を通ったタグを画面に置く処理は asp_tag_place.js に分けた。
 * タグは「そのまま貼る」（規約でリンクの改変が禁止のため）。ただし何でも通すと危ないので、<a> と <img>（と、その決まった属性）だけを認める。
 * <script>・on〜（イベント）・javascript: などは1つでもあれば全体を使わない。URLのホスト名は ASP_LIST に書いたものだけ。
 * toolbox_validate.js（道具箱）と pr_link_validate.js（日記の紹介枠）、asp_tag_place.js から使われる。tests/asp_tag.test.js でテストする。
 */

// タグ全体の文字数の上限（もしもの本物のタグでも約800文字。長すぎるものは貼り間違いとして止める）
const ASP_TAG_MAX_LENGTH = 3000;
// 置いてよい部品の数の上限（<a>・<img> と閉じタグを除いた数。ASPの文字リンク＋計測画像なら2〜3個）
const ASP_TAG_MAX_ELEMENTS = 6;
// タグごとに書いてよい属性（これ以外は使わない。on〜のイベントや id・class は入れない）
const ASP_TAG_ALLOWED_ATTRIBUTES = {
  a: ["href", "rel", "target", "referrerpolicy", "attributionsrc"],
  img: ["src", "width", "height", "border", "alt", "style", "loading"]
};
// 属性の値の形（ここに合うものだけ通す）
const ASP_TAG_VALUE_PATTERNS = {
  rel: /^[a-z ]{1,60}$/,
  target: /^(_blank|_self)$/,
  // 許す値：参照元を送らない・サイト名だけ送る値と、no-referrer-when-downgrade（もしもの標準タグが使う。タグを変えずに貼るため許す。
  // 送られるのは公開ページのURLだけなので許容）。unsafe-url など、それ以外の値は使わない
  referrerpolicy: /^(no-referrer|no-referrer-when-downgrade|origin|strict-origin|same-origin|origin-when-cross-origin|strict-origin-when-cross-origin)$/,
  attributionsrc: /^$/,
  width: /^\d{1,4}$/,
  height: /^\d{1,4}$/,
  border: /^\d{1,2}$/,
  loading: /^(lazy|eager)$/,
  // 画像の枠線を消すだけの style（もしもの計測用画像が使う）
  style: /^\s*border\s*:\s*(none|0)\s*;?\s*$/
};
// 1つのタグ（<a …> / </a> / <img …>）を読み取る形。属性は「名前」か「名前="値"」だけ
const ASP_TAG_TOKEN_PATTERN = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[a-zA-Z][a-zA-Z0-9-]*(?:\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))?)*)\s*(\/?)>/y;
// 属性1つを読み取る形
const ASP_TAG_ATTRIBUTE_PATTERN = /\s+([a-zA-Z][a-zA-Z0-9-]*)(?:\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)'))?/y;
// リンクの先として認める始まり。「//」で始まる書き方（もしものタグが使う）は https のページでは https になる
const ASP_TAG_URL_PREFIXES = ["https://", "//"];
// 「//」始まりのURLのホスト名を調べるときに、先頭につける文字（https のページでは https になるため）
const ASP_TAG_PROTOCOL_RELATIVE_FIX = "https:";

/**
 * 属性の値の中の、決まった5種類の文字の表し方（&amp; など）を元の文字に戻す。
 * @param {string} text 属性の値
 * @returns {string} 戻した文字
 * @example decodeAspTagText("a=1&amp;b=2") // "a=1&b=2"
 */
function decodeAspTagText(text) {
  return text.replace(/&(amp|lt|gt|quot|#39);/g, function (whole, name) {
    const table = { amp: "&", lt: "<", gt: ">", quot: "\"", "#39": "'" };
    return table[name];
  });
}

/**
 * タグの文字から属性（名前と値）の一覧を読み取る。値のない属性（attributionsrc など）の値は ""。
 * @param {string} attributeText 開きタグの中の属性の部分
 * @returns {{ name: string, value: string }[]} 属性の一覧
 * @example readAspTagAttributes(' href="https://a.example/x" rel="nofollow"')
 */
function readAspTagAttributes(attributeText) {
  const attributes = [];
  const pattern = new RegExp(ASP_TAG_ATTRIBUTE_PATTERN.source, "y");
  let match = pattern.exec(attributeText);
  while (match !== null) {
    let value = "";
    if (match[2] !== undefined) value = match[2];
    if (match[3] !== undefined) value = match[3];
    attributes.push({ name: match[1].toLowerCase(), value: decodeAspTagText(value) });
    match = pattern.exec(attributeText);
  }
  return attributes;
}

/**
 * タグの文字を読み取り、部品の並び（<a> は中身つき）にする。許していない書き方があれば問題点に入れる（検査は findAspTagProblems）。
 * @param {*} tag ASPのタグの文字
 * @returns {{ nodes: object[], problems: string[] }} nodes：{ type: "a"|"img"|"text", attributes, children, text }の並び
 * @example parseAspTag('<a href="https://a.example/">名前</a>') // { nodes: [{ type: "a", … }], problems: [] }
 */
function parseAspTag(tag) {
  const result = { nodes: [], problems: [] };
  if (typeof tag !== "string" || tag.trim() === "") {
    result.problems.push("タグが空です");
    return result;
  }
  if (tag.length > ASP_TAG_MAX_LENGTH) {
    result.problems.push("タグが" + ASP_TAG_MAX_LENGTH + "文字を超えています");
    return result;
  }
  const pattern = new RegExp(ASP_TAG_TOKEN_PATTERN.source, "y");
  let position = 0;
  let openLink = null;
  while (position < tag.length && result.problems.length === 0) {
    const textEnd = tag.indexOf("<", position);
    const chunkEnd = textEnd === -1 ? tag.length : textEnd;
    if (chunkEnd > position) {
      addAspTagText(result, openLink, decodeAspTagText(tag.slice(position, chunkEnd)));
      position = chunkEnd;
      continue;
    }
    pattern.lastIndex = position;
    const match = pattern.exec(tag);
    if (match === null) {
      result.problems.push("読み取れない書き方があります（<a> と <img> 以外・コメント・引用符のない属性などは使えません）");
      break;
    }
    openLink = applyAspTagToken(result, openLink, match);
    position = pattern.lastIndex;
  }
  if (openLink !== null && result.problems.length === 0) {
    result.problems.push("<a> が </a> で閉じられていません");
  }
  return result;
}

/**
 * 文字（タグとタグのあいだ）を、リンクの中なら中身に、外なら空白だけ許して置く。
 * @param {{ nodes: object[], problems: string[] }} result 読み取りの途中の結果
 * @param {object|null} openLink 開いている <a>（なければ null）
 * @param {string} text 文字
 * @returns {void}
 */
function addAspTagText(result, openLink, text) {
  if (openLink !== null) {
    openLink.children.push({ type: "text", text: text });
    return;
  }
  if (text.trim() !== "") {
    result.problems.push("<a> の外に文字があります");
  }
}

/**
 * 読み取ったタグ1つ（<a …>・</a>・<img …>）を結果に入れる。許していないタグ・属性は問題点にする。
 * @param {{ nodes: object[], problems: string[] }} result 読み取りの途中の結果
 * @param {object|null} openLink 開いている <a>（なければ null）
 * @param {string[]} match ASP_TAG_TOKEN_PATTERN の結果（[1]閉じか・[2]タグ名・[3]属性）
 * @returns {object|null} このあと開いている <a>（なければ null）
 */
function applyAspTagToken(result, openLink, match) {
  const isClosing = match[1] === "/";
  const tagName = match[2].toLowerCase();
  if (tagName !== "a" && tagName !== "img") {
    result.problems.push("使えないタグ <" + tagName + "> があります（使えるのは <a> と <img> だけ）");
    return openLink;
  }
  if (isClosing) {
    if (tagName !== "a" || openLink === null) {
      result.problems.push("閉じタグ </" + tagName + "> の位置が正しくありません");
    }
    return null;
  }
  if (tagName === "a" && openLink !== null) {
    result.problems.push("<a> の中に <a> があります");
  }
  const node = { type: tagName, attributes: readAspTagAttributes(match[3]), children: [], text: "" };
  result.problems.push.apply(result.problems, findAttributeProblems(node));
  if (countAspTagElements(result) >= ASP_TAG_MAX_ELEMENTS) {
    result.problems.push("部品が" + ASP_TAG_MAX_ELEMENTS + "個を超えています");
  }
  if (openLink !== null) {
    openLink.children.push(node);
  } else {
    result.nodes.push(node);
  }
  if (tagName === "a" && match[4] !== "/") {
    return node;
  }
  return openLink;
}

/**
 * これまでに読み取った <a>・<img> の数を数える（<a> の中の <img> も含む）。
 * @param {{ nodes: object[] }} result 読み取りの途中の結果
 * @returns {number} 数
 */
function countAspTagElements(result) {
  let count = 0;
  result.nodes.forEach(function (node) {
    count += 1;
    count += node.children.filter(function (child) { return child.type === "img"; }).length;
  });
  return count;
}

/**
 * 属性が、許した名前・値の形かを調べる（URLのホスト名の確認はここではしない）。
 * @param {{ type: string, attributes: { name: string, value: string }[] }} node 読み取った部品
 * @returns {string[]} 問題点
 */
function findAttributeProblems(node) {
  const problems = [];
  const seenNames = [];
  node.attributes.forEach(function (attribute) {
    // 同じ属性が2回あると、検査は1つ目・画面は2つ目の値を使うことになるため止める
    if (seenNames.includes(attribute.name)) {
      problems.push("同じ属性「" + attribute.name + "」が2回あります");
      return;
    }
    seenNames.push(attribute.name);
    if (!ASP_TAG_ALLOWED_ATTRIBUTES[node.type].includes(attribute.name)) {
      problems.push("<" + node.type + "> に使えない属性「" + attribute.name + "」があります");
      return;
    }
    // rel に opener があると、開いた先から元のページを操作できてしまう（noopener は可）
    if (attribute.name === "rel" && /(^| )opener( |$)/.test(attribute.value)) {
      problems.push("属性「rel」に opener は使えません");
    }
    const pattern = ASP_TAG_VALUE_PATTERNS[attribute.name];
    if (pattern !== undefined && !pattern.test(attribute.value)) {
      problems.push("属性「" + attribute.name + "」の値の形が正しくありません");
    }
  });
  return problems;
}

/**
 * URL（href・src の値）が、https:// か // で始まり、ホスト名が許したものかを調べる。
 * @param {string} url URL
 * @param {string[]} allowedHosts 許したホスト名
 * @returns {boolean} 正しければ true
 * @example isAllowedAspUrl("https://px.a8.net/x", ["px.a8.net"]) // true
 */
function isAllowedAspUrl(url, allowedHosts) {
  if (!ASP_TAG_URL_PREFIXES.some(function (prefix) { return url.startsWith(prefix); })) {
    return false;
  }
  try {
    const fullUrl = url.startsWith("//") ? ASP_TAG_PROTOCOL_RELATIVE_FIX + url : url;
    return allowedHosts.includes(new URL(fullUrl).hostname);
  } catch (error) {
    return false;
  }
}

/**
 * 読み取った部品の中のURLを調べる。リンク（href）は asp.linkHosts、画像（src）は asp.beaconHosts のホストだけ。
 * 外側に <a> が1つもないタグ（画像だけ）も、リンクがないものとして止める。
 * @param {object[]} nodes 読み取った外側の部品
 * @param {{ linkHosts: string[], beaconHosts: string[] }} asp site_config.js の ASP_LIST の1件
 * @returns {string[]} 問題点
 */
function findAspTagUrlProblems(nodes, asp) {
  const problems = [];
  const allNodes = [];
  nodes.forEach(function (node) {
    allNodes.push(node);
    node.children.forEach(function (child) {
      if (child.type === "img") allNodes.push(child);
    });
  });
  if (!nodes.some(function (node) { return node.type === "a"; })) {
    problems.push("リンク（<a>）がありません");
  }
  allNodes.forEach(function (node) {
    const isLink = node.type === "a";
    const attributeName = isLink ? "href" : "src";
    const hosts = isLink ? asp.linkHosts : asp.beaconHosts;
    const label = isLink ? "リンク（href）" : "計測用画像（src）";
    const attribute = node.attributes.find(function (item) { return item.name === attributeName; });
    if (attribute === undefined || !isAllowedAspUrl(attribute.value, hosts)) {
      problems.push(label + "のURLがないか、https:// で始まっていないか、" + hosts.join("・") + " 以外のホストです");
    }
  });
  return problems;
}

/**
 * タグの文字を検査して、問題点を日本語で返す。問題がなければ空の配列。
 * @param {*} tag ASPのタグの文字
 * @param {{ linkHosts: string[], beaconHosts: string[] }} asp site_config.js の ASP_LIST の1件
 * @returns {string[]} 問題点の説明の一覧
 * @example findAspTagProblems('<a href="https://px.a8.net/x" rel="nofollow">名</a>', ASP_LIST[0]) // []
 * @example findAspTagProblems('<script>x</script>', ASP_LIST[0]) // ["使えないタグ <script> があります…"]
 */
function findAspTagProblems(tag, asp) {
  const parsed = parseAspTag(tag);
  if (parsed.problems.length > 0) {
    return parsed.problems;
  }
  return findAspTagUrlProblems(parsed.nodes, asp);
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { parseAspTag, findAspTagProblems, isAllowedAspUrl };
}
