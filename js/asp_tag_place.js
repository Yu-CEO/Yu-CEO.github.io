/*
 * asp_tag_place.js：検査を通ったASPのタグを、中身を変えずに画面の部品として置く
 * 主な関数：appendAspTag（入れ物にタグを置く）、hasAspTagImage（計測用の画像があるか）
 * HTMLとして一括で流し込む書き方は使わず、asp_tag.js の parseAspTag が読み取った結果から部品を1つずつ作る（読み取れなかったものを紛れ込ませないため）。
 * 検査（asp_tag.js の findAspTagProblems）を通ったタグだけを渡すこと。
 * toolbox_view.js（道具箱）と pr_link_view.js（日記の紹介枠）から使われる。tests/asp_tag.test.js でテストする。
 */

// Node.js（テスト）では、タグの読み取りを require で読み込んで、ブラウザと同じ名前で使えるようにする
if (typeof module !== "undefined" && module.exports) {
  globalThis.parseAspTag = require("./asp_tag.js").parseAspTag;
}

/**
 * タグの中に、計測用の画像（<img>）があるかを調べる。注意書きの出し分けに使う。
 * @param {*} tag ASPのタグの文字（検査を通ったもの）
 * @returns {boolean} 画像があれば true
 * @example hasAspTagImage('<a href="https://x/">a</a><img src="https://y/0.gif">') // true
 */
function hasAspTagImage(tag) {
  return typeof tag === "string" && /<img\b/i.test(tag);
}

/**
 * 読み取った部品1つを、画面の部品にする（属性はそのまま写す。文字は文字として入れる）。
 * @param {object} node parseAspTag の部品
 * @returns {HTMLElement|Text} 作った部品
 */
function buildAspTagNode(node) {
  if (node.type === "text") {
    return document.createTextNode(node.text);
  }
  const element = document.createElement(node.type);
  node.attributes.forEach(function (attribute) {
    element.setAttribute(attribute.name, attribute.value);
  });
  node.children.forEach(function (child) {
    element.appendChild(buildAspTagNode(child));
  });
  return element;
}

/**
 * 検査を通ったタグを、入れ物の中に置く。タグの中身（属性・文字）は変えず、足しもしない（rel・target も足さない）。
 * @param {HTMLElement} container 置く場所
 * @param {string} tag 検査を通ったタグ
 * @returns {number} 置いた部品（<a>・<img>）の数
 * @example appendAspTag(box, '<a href="https://px.a8.net/x" rel="nofollow">名</a>') // 1
 */
function appendAspTag(container, tag) {
  const nodes = parseAspTag(tag).nodes;
  nodes.forEach(function (node) {
    container.appendChild(buildAspTagNode(node));
  });
  return nodes.length;
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { appendAspTag, hasAspTagImage };
}
