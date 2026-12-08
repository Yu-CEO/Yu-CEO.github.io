/*
 * showcase_zoom.js：最初の画面の大きなアバターが、スクロールに合わせて少し大きくなる（倍率は css/tokens.css の --zoom-from→1倍）
 * CSS 変数 --p（0→1）を入れるだけ。見えている間だけ計算する（見えない間はスクロールのたびに計算しない）。
 * 動きを減らす設定のときは何もしない（CSS の初期値 --p:1 のまま＝拡大しきった大きさ）。
 * 主な関数：computeZoomProgress（--p の値を計算。画面に触れない）、startShowcaseZoom（動きを始める）
 * main.js・main_en.js から使われる。tests/apple_home.test.js でテストする。
 */

const ZOOM_END_RATIO = 0.7; // 画像の上端が画面の上から30%の高さまで来たら拡大しきる（画面の高さの70%分を使う）

/**
 * 拡大の進み具合（0〜1）を計算する。
 * @param {number} top 画像の上端の、画面の上からの距離（px）
 * @param {number} viewportHeight 画面の高さ（px）
 * @returns {number} 0（画面の下にあるとき）〜1（拡大しきった）
 * @example computeZoomProgress(800, 800) // 0
 * @example computeZoomProgress(240, 800) // 1
 */
function computeZoomProgress(top, viewportHeight) {
  const height = viewportHeight > 0 ? viewportHeight : 1;
  const progress = (height - top) / (height * ZOOM_END_RATIO);
  return Math.max(0, Math.min(1, progress));
}

// 今の位置から --p を計算して入れる
function updateZoom(showcase) {
  const top = showcase.getBoundingClientRect().top;
  showcase.style.setProperty("--p", computeZoomProgress(top, window.innerHeight).toFixed(3));
}

/**
 * アバターの拡大を始める。部品がない・IntersectionObserver が使えない・動きを減らす設定のときは、拡大しない（CSS の初期値＝1のまま）。
 * @param {string} showcaseId アバターを包む部品の id
 * @returns {boolean} 始めたら true
 * @example startShowcaseZoom("showcase")
 */
function startShowcaseZoom(showcaseId) {
  const showcase = document.getElementById(showcaseId);
  // 動きを減らす設定の判定は scroll_reveal.js の readReducedMotion と同じもの（index.html・en/index.html で scroll_reveal.js のあとに読み込む）
  if (showcase === null || readReducedMotion() || !("IntersectionObserver" in window)) {
    return false;
  }
  let visible = false;
  let waiting = false;
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    if (visible) {
      updateZoom(showcase);
    }
  }).observe(showcase);
  window.addEventListener("scroll", function () {
    if (visible && !waiting) {
      waiting = true;
      // 1コマに1回だけ計算する（スクロールの途中で何度も計算して重くならないように）
      window.requestAnimationFrame(function () {
        waiting = false;
        updateZoom(showcase);
      });
    }
  }, { passive: true });
  updateZoom(showcase);
  return true;
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { computeZoomProgress };
}
