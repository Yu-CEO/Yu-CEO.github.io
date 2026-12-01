/*
 * pr_link_click.js：紹介枠のリンクが押されたら、GoatCounter に「どのリンクか（短い名前）」だけを1回送る
 * 主な関数：startPrLinkClick（タグを置いた外側の枠でクリックを拾う）、handlePrLinkClick（押されたときの処理）
 * ASPのタグ（<a>）には何も付けず、外側の枠（.d-used-tag）で拾う（規約でタグの改変が禁止のため）。リンク先への移動は止めない。
 * 送るかどうか・送信用URLは analytics_path.js の planEventCount（「トラッキングしない」・公開サイト以外では送らない）、
 * 送り方は analytics_beacon.js の画像の読み込み（閲覧の計測と同じ）。送るのは「pr-＋短い名前」だけで、記事の題名・本文・読者の情報は送らない。
 * pr_link_view.js から使われる。tests/pr_link_click.test.js でテストする。
 */

// Node.js（テスト）では、ほかのファイルの関数を require で読み込んで、ブラウザと同じ名前で使えるようにする
if (typeof module !== "undefined" && module.exports) {
  globalThis.planEventCount = require("./analytics_path.js").planEventCount;
  globalThis.readPageInfo = require("./analytics_beacon.js").readPageInfo;
  globalThis.sendCountImage = require("./analytics_beacon.js").sendCountImage;
}

// 計測の名前の前につける印（閲覧の数字と区別するため）
const PR_LINK_EVENT_PREFIX = "pr-";
// このページで送った名前（同じリンクを何度押しても1回だけ数えるため）
const prLinkSentNames = [];

/**
 * 押されたものが、タグの中のリンク（<a>）かどうかを調べる。
 * @param {*} target クリックされた部品
 * @returns {boolean} リンクの中なら true
 */
function isPrLinkTarget(target) {
  return target !== null && typeof target === "object" && typeof target.closest === "function" && target.closest("a") !== null;
}

/**
 * 押されたときの処理。リンクの中が押され、まだ送っておらず、送ってよい条件のときだけ1回送る。
 * 例外は受け止め、リンク先への移動を止めない（移動を止める命令は使わない）。
 * @param {*} target クリックされた部品
 * @param {string} linkName 紹介の短い名前（data-link-name の値）
 * @param {object} config site_config.js の SITE_CONFIG
 * @param {{ location: object, document: object, navigator: object }} environment ブラウザの window にあたるもの
 * @returns {boolean} 送ったら true
 * @example handlePrLinkClick(event.target, "book-01", SITE_CONFIG, window)
 */
function handlePrLinkClick(target, linkName, config, environment) {
  try {
    const eventName = PR_LINK_EVENT_PREFIX + linkName;
    if (!isPrLinkTarget(target) || prLinkSentNames.includes(eventName)) {
      return false;
    }
    const plan = planEventCount(config, readPageInfo(environment), eventName);
    if (!plan.send) {
      return false;
    }
    prLinkSentNames.push(eventName);
    sendCountImage(environment.document, plan.url);
    return true;
  } catch (error) {
    // 計測は無くても困らないので、失敗しても何も表示せず、移動もそのまま
    return false;
  }
}

/**
 * タグを置いた外側の枠にクリックの見張りを付ける。リンク（<a>）自体には何も付けない。
 * @param {HTMLElement} tagArea タグを置いた場所（data-link-name を持つ）
 * @param {object} config site_config.js の SITE_CONFIG
 * @param {object} environment ブラウザの window にあたるもの
 * @returns {void}
 * @example startPrLinkClick(tagArea, SITE_CONFIG, window)
 */
function startPrLinkClick(tagArea, config, environment) {
  tagArea.addEventListener("click", function (event) {
    handlePrLinkClick(event.target, tagArea.getAttribute("data-link-name"), config, environment);
  });
}

/**
 * テスト用：「送った」名前の記録を空にする（ブラウザでは使わない）。
 * @returns {void}
 */
function resetPrLinkClickForTest() {
  prLinkSentNames.length = 0;
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { startPrLinkClick, handlePrLinkClick, resetPrLinkClickForTest };
}
