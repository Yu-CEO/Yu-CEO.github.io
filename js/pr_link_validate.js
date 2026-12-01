/*
 * pr_link_validate.js：日記の紹介枠のデータ（pr_link_data.js）が決まった形かを検査する（画面には触れない）
 * 主な関数：pickPrLink（日記の日付から、出してよい紹介1件とASPを選ぶ）、findPrLinkProblems（1件の問題点）
 * 出さない条件：その日の設定がない／2件以上ある／必須の項目がない／決まった形でない／禁止の言葉がある／ASP・タグの検査を通らない。
 * タグの検査は asp_tag.js。pr_link_view.js から使われる。tests/pr_link_validate.test.js でテストする。
 */

// Node.js（テスト）では、タグの検査を require で読み込んで、ブラウザと同じ名前で使えるようにする
if (typeof module !== "undefined" && module.exports) {
  globalThis.findAspTagProblems = require("./asp_tag.js").findAspTagProblems;
  globalThis.parseAspTag = require("./asp_tag.js").parseAspTag;
}

// 必ず書く項目
const PR_LINK_REQUIRED_FIELDS = ["linkName", "kind", "name", "note", "asp", "destination", "tag"];
// 書いてよい項目（これ以外は書き間違いとして止める）
const PR_LINK_ALLOWED_FIELDS = PR_LINK_REQUIRED_FIELDS;
// kind に使ってよい値
const PR_LINK_KINDS = ["used", "book"];
// 数えるときの短い名前の形（英小文字・数字・ハイフンだけ。analytics_path.js のイベント名と同じ形）
const PR_LINK_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;
// 日記の日付として使ってよい形
const PR_LINK_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// 文字数の上限（枠からはみ出さず、短い体験談にとどめるため）
const PR_LINK_TEXT_LIMITS = { name: 40, note: 100, destination: 20 };
// 文面に使わない言葉（勧誘・成果の約束に見える言い回しを防ぐため。規約の「おすすめ」禁止も含む）
const PR_LINK_BANNED_WORDS = ["おすすめ", "オススメ", "お勧め", "儲かる", "必ず", "絶対", "損しない", "買うべき", "始めるべき", "一番お得", "ランキング", "No.1"];

/**
 * 値が空でない文字かどうかを調べる。
 * @param {*} value 調べる値
 * @returns {boolean} 空でない文字なら true
 * @example isFilledPrLinkText("本") // true
 */
function isFilledPrLinkText(value) {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * 項目名・必須・決まった値・文字数・禁止の言葉を調べる（タグ以外）。
 * @param {object} entry 紹介1件
 * @returns {string[]} 問題点
 * @example findPrLinkTextProblems({ linkName: "A B" }) // ["「linkName」が…", "「kind」がないか、空です", …]
 */
function findPrLinkTextProblems(entry) {
  const problems = [];
  Object.keys(entry).forEach(function (fieldName) {
    if (!PR_LINK_ALLOWED_FIELDS.includes(fieldName)) {
      problems.push("決まっていない項目名「" + fieldName + "」があります");
    }
  });
  PR_LINK_REQUIRED_FIELDS.forEach(function (fieldName) {
    if (!isFilledPrLinkText(entry[fieldName])) problems.push("「" + fieldName + "」がないか、空です");
  });
  if (isFilledPrLinkText(entry.linkName) && !PR_LINK_NAME_PATTERN.test(entry.linkName)) {
    problems.push("「linkName」は英小文字・数字・ハイフンだけ（40文字以内）にしてください");
  }
  if (isFilledPrLinkText(entry.kind) && !PR_LINK_KINDS.includes(entry.kind)) {
    problems.push("「kind」は「" + PR_LINK_KINDS.join("」か「") + "」にしてください");
  }
  Object.keys(PR_LINK_TEXT_LIMITS).forEach(function (fieldName) {
    const text = entry[fieldName];
    if (typeof text === "string" && text.length > PR_LINK_TEXT_LIMITS[fieldName]) {
      problems.push("「" + fieldName + "」が" + PR_LINK_TEXT_LIMITS[fieldName] + "文字を超えています");
    }
    if (typeof text === "string") {
      PR_LINK_BANNED_WORDS.forEach(function (word) {
        if (text.includes(word)) problems.push("「" + fieldName + "」に使わない言葉「" + word + "」が入っています");
      });
    }
  });
  return problems;
}

/**
 * 紹介1件の問題点を調べる。ASPが ASP_LIST にあること、タグが asp_tag.js の検査を通ることも含む。
 * @param {*} entry 紹介1件
 * @param {object[]} aspList site_config.js の ASP_LIST
 * @returns {string[]} 問題点（なければ空の配列）
 * @example findPrLinkProblems({}, ASP_LIST) // ["「linkName」がないか、空です", …]
 */
function findPrLinkProblems(entry, aspList) {
  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    return ["{ } の形になっていません"];
  }
  const problems = findPrLinkTextProblems(entry);
  const asp = findPrLinkAsp(aspList, entry.asp);
  if (isFilledPrLinkText(entry.asp) && asp === undefined) {
    problems.push("「asp」が ASP_LIST にない名前（" + entry.asp + "）です");
  }
  if (asp !== undefined && isFilledPrLinkText(entry.tag)) {
    problems.push.apply(problems, findAspTagProblems(entry.tag, asp));
    problems.push.apply(problems, findImageInLinkProblems(entry.tag));
  }
  return problems;
}

/**
 * <a> の中に <img>（商品画像などの表示用の画像）があるタグを止める。紹介枠は文字リンクだけ。
 * リンクの外に置く 1px の計測用画像は、そのまま使える。
 * @param {string} tag 検査を通ったタグ
 * @returns {string[]} 問題点
 * @example findImageInLinkProblems('<a href="https://x/"><img src="https://y/"></a>') // ["…文字リンクだけ…"]
 */
function findImageInLinkProblems(tag) {
  const hasImageInLink = parseAspTag(tag).nodes.some(function (node) {
    return node.type === "a" && node.children.some(function (child) { return child.type === "img"; });
  });
  if (hasImageInLink) {
    return ["紹介枠のタグは文字リンクだけです（<a> の中に画像を入れたタグは使えません。計測用の画像はリンクの外にあるものだけ）"];
  }
  return [];
}

/**
 * ASP_LIST から id が合うASPを探す。
 * @param {*} aspList site_config.js の ASP_LIST
 * @param {*} aspId 探す id
 * @returns {object|undefined} 見つかったASP
 * @example findPrLinkAsp([{ id: "a8" }], "a8") // { id: "a8" }
 */
function findPrLinkAsp(aspList, aspId) {
  if (!Array.isArray(aspList)) {
    return undefined;
  }
  return aspList.find(function (asp) {
    return asp !== null && typeof asp === "object" && asp.id === aspId;
  });
}

/**
 * 日記の日付から、出してよい紹介1件とそのASPを選ぶ。出さないときは entry を null にして、理由（開発者向け）を返す。
 * 設定がない日は理由も空（ふつうの日なので何も言わない）。
 * @param {*} data PR_LINK_DATA（日付 → [紹介1件]）
 * @param {*} entryDate 日記の日付（"YYYY-MM-DD"）
 * @param {object[]} aspList site_config.js の ASP_LIST
 * @returns {{ entry: (object|null), asp: (object|null), problems: string[] }}
 * @example pickPrLink({}, "2026-12-02", ASP_LIST) // { entry: null, asp: null, problems: [] }
 */
function pickPrLink(data, entryDate, aspList) {
  const none = { entry: null, asp: null, problems: [] };
  if (data === null || typeof data !== "object" || !PR_LINK_DATE_PATTERN.test(String(entryDate))) {
    return none;
  }
  if (!Object.prototype.hasOwnProperty.call(data, entryDate)) {
    return none;
  }
  const list = data[entryDate];
  if (!Array.isArray(list) || list.length === 0) {
    return { entry: null, asp: null, problems: ["紹介枠は [ { … } ] の形で1件書いてください"] };
  }
  if (list.length > 1) {
    return { entry: null, asp: null, problems: ["1つの記事に紹介枠は1件までです（" + list.length + "件書かれています）"] };
  }
  const problems = findPrLinkProblems(list[0], aspList);
  if (problems.length > 0) {
    return { entry: null, asp: null, problems: problems };
  }
  return { entry: list[0], asp: findPrLinkAsp(aspList, list[0].asp), problems: [] };
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { pickPrLink, findPrLinkProblems, PR_LINK_BANNED_WORDS };
}
