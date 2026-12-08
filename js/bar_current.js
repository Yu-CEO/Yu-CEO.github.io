/*
 * bar_current.js：上のメニューで、今見ている場面のリンクに印（aria-current。色と太字）をつける
 * 見ている場面は IntersectionObserver で調べる（画面の真ん中あたりに来た場面）。使えない環境では印をつけない。
 * 主な関数：markCurrentBarLink（リンクの href と場面の id を比べて印をつける。画面の細部には触れない）、startBarCurrent（見張りを始める）
 * main.js・main_en.js から使われる。tests/apple_home.test.js でテストする。
 */

const BAR_CURRENT_MARGIN = "-45% 0px -50% 0px"; // 画面の真ん中の細い帯に入った場面を「今見ている場面」とする

/**
 * メニューのリンクのうち、場面の id に合うものだけに aria-current="true" をつける。
 * @param {{ getAttribute: Function, setAttribute: Function }[]} links メニューのリンク
 * @param {string} sceneId 今見ている場面の id
 * @returns {number} 印をつけたリンクの数
 * @example markCurrentBarLink(links, "tools") // href="#tools" のリンクに印がつき、1 を返す
 */
function markCurrentBarLink(links, sceneId) {
  let marked = 0;
  links.forEach(function (link) {
    const isCurrent = link.getAttribute("href") === "#" + sceneId;
    link.setAttribute("aria-current", String(isCurrent));
    if (isCurrent) {
      marked += 1;
    }
  });
  return marked;
}

/**
 * 見張りを始める。
 * @param {string[]} sceneIds メニューが指す場面の id
 * @returns {boolean} 始めたら true
 * @example startBarCurrent(["today-scene", "tools", "diary-latest"])
 */
function startBarCurrent(sceneIds) {
  if (!("IntersectionObserver" in window)) {
    return false;
  }
  const links = Array.from(document.querySelectorAll("[data-nav]"));
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        markCurrentBarLink(links, entry.target.id);
      }
    });
  }, { rootMargin: BAR_CURRENT_MARGIN });
  sceneIds.forEach(function (id) {
    const scene = document.getElementById(id);
    if (scene !== null) {
      observer.observe(scene);
    }
  });
  return true;
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { markCurrentBarLink };
}
