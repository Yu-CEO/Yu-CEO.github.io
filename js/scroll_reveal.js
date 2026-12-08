/*
 * scroll_reveal.js：場面が画面に入ったときに「ふわっと出る」動きをつける
 * 動きを足すのは、JS が動いて・IntersectionObserver（画面に入ったかを教えてくれるブラウザの機能）が使えて・動きを減らす設定でないときだけ。
 * そうでないときは <html class="motion"> を付けないので、CSS（home_motion.css）は何も隠さず、全部の中身が最初から見える。
 * 主な関数：shouldUseMotion（動きを使ってよいか。画面に触れない）、startScrollReveal（動きを始める）
 * main.js・main_en.js から使われる。tests/apple_home.test.js でテストする。
 */

const REVEAL_CLASS = "rv";             // ふわっと出す部品につける class（home_motion.css）
const REVEALED_CLASS = "in";           // 出し終わった印の class
const MOTION_CLASS = "motion";         // 動きを使うとき <html> につける class
const REVEAL_VISIBLE_RATIO = 0.12;     // 部品の12%が見えたら出す（小さすぎると出る前にスクロールが進むため）
const REVEAL_BOTTOM_MARGIN = "0px 0px -10% 0px"; // 画面の下の10%に入ったときは、まだ出さない（出る瞬間が見えるように）

/**
 * 動きを使ってよいかを決める。
 * @param {boolean} hasObserver IntersectionObserver が使えるか
 * @param {boolean} prefersReducedMotion 「動きを減らす」設定か
 * @returns {boolean} 使ってよいなら true
 * @example shouldUseMotion(true, false) // true
 * @example shouldUseMotion(true, true)  // false
 */
function shouldUseMotion(hasObserver, prefersReducedMotion) {
  return hasObserver && !prefersReducedMotion;
}

/**
 * 「動きを減らす」設定の状態を調べる（調べられない環境では false）。showcase_zoom.js からも使う。
 * @returns {boolean} 動きを減らす設定なら true
 * @example readReducedMotion()
 */
function readReducedMotion() {
  if (typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// 画面に入った部品に「出し終わった」印をつけ、もう見張らない
function revealEntries(entries, observer) {
  entries.forEach(function (entry) {
    if (entry.isIntersecting) {
      entry.target.classList.add(REVEALED_CLASS);
      observer.unobserve(entry.target);
    }
  });
}

/**
 * 動きを始める。
 * @returns {boolean} 動きを使い始めたら true
 * @example startScrollReveal()
 */
function startScrollReveal() {
  const root = document.documentElement;
  const useMotion = shouldUseMotion("IntersectionObserver" in window, readReducedMotion());
  if (!useMotion) {
    root.classList.remove(MOTION_CLASS);
    return false;
  }
  root.classList.add(MOTION_CLASS);
  const observer = new IntersectionObserver(revealEntries, { rootMargin: REVEAL_BOTTOM_MARGIN, threshold: REVEAL_VISIBLE_RATIO });
  document.querySelectorAll("." + REVEAL_CLASS).forEach(function (element) {
    if (!element.classList.contains(REVEALED_CLASS)) {
      observer.observe(element);
    }
  });
  return true;
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { shouldUseMotion };
}
