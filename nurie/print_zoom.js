// プレビューの拡大表示：プレビューを押すと、画面いっぱいの上に紙を大きく描き直して出す（番号が読める大きさ）
// 主な関数：openZoom（拡大して出す）／closeZoom（閉じる）／bindZoom（プレビューを押したときの動きをつける）
// 紙は print_render.js の renderPageToCanvas で、プレビューより細かく描き直す（番号は文字で描くので拡大してもくっきりする）。通信はしない。指で動かすのは画面のスクロールまかせ
// print_app.js から使われる。ブラウザ専用（document を使う）

const ZOOM_FACTOR = 3;               // プレビューの幅の何倍で出すか。A4全体が幅約9cmに見える画面でも、番号（約3.4mm）が約1cm弱＝読める大きさになる
const ZOOM_MIN_CSS_WIDTH = 900;      // 拡大したときの紙の幅の下限（CSS px）。プレビューが小さい画面でも番号が読めるように
const ZOOM_MAX_PIXEL_WIDTH = 2400;   // 描き直す幅の上限（px）。これ以上はメモリを使うだけで見た目が変わらない
const ZOOM_MAX_PIXEL_RATIO = 2;      // 画面の細かさ（devicePixelRatio）の上限

/**
 * 拡大表示を開く。紙を大きく描き直し、枠の真ん中あたりから見せる。返すものなし
 * @param {object} model 出しているページのモデル（print_page.js）
 * @param {string} language "ja" か "en"（拡大表示の見出しの言語）
 */
function openZoom(model, language) {
  const overlay = document.getElementById("zoom");
  const canvas = document.getElementById("zoomcanvas");
  const previewWidth = document.getElementById("paper").clientWidth;
  const cssWidth = Math.max(ZOOM_MIN_CSS_WIDTH, previewWidth * ZOOM_FACTOR);
  const ratio = Math.min(ZOOM_MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
  const pixelWidth = Math.min(ZOOM_MAX_PIXEL_WIDTH, cssWidth * ratio);
  renderPageToCanvas(canvas, model, pixelWidth);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssWidth * (canvas.height / canvas.width)}px`;
  overlay.setAttribute("aria-label", printText(language, "zoomLabel"));
  overlay.hidden = false;
  document.body.classList.add("zoom-open"); // 後ろの画面が動かないようにする
  const scroller = document.getElementById("zoomscroll");
  scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  scroller.scrollTop = 0;
  document.getElementById("zoomclose").focus();
}

/**
 * 拡大表示を閉じて、プレビューにもどる。描いた大きな絵は捨てる（メモリを返すため）。返すものなし
 */
function closeZoom() {
  const canvas = document.getElementById("zoomcanvas");
  document.getElementById("zoom").hidden = true;
  document.body.classList.remove("zoom-open");
  canvas.width = 0;
  canvas.height = 0;
  document.getElementById("paper").focus();
}

/**
 * プレビューを押す（またはキーボードの Enter・スペース）と拡大、閉じるボタン・Esc・外側で閉じる動きをつける。返すものなし
 * @param {function(): ({model:object, language:string}|null)} getCurrent いま拡大できるページ（なければ null）を返す関数
 */
function bindZoom(getCurrent) {
  const preview = document.getElementById("paper");
  const open = () => {
    const current = getCurrent();
    if (current) openZoom(current.model, current.language);
  };
  preview.addEventListener("click", open);
  preview.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  });
  document.getElementById("zoomclose").addEventListener("click", closeZoom);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.getElementById("zoom").hidden) closeZoom();
  });
}
