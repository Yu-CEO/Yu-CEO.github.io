// 印刷向けの線画：写真から「白と黒の2色だけ」の線を作る。画面なし・計算だけ
// 主な関数：makeLineMask（線の位置を黒＝1で返す）／removeSpecks（小さな点のゴミを消す）／lineRadiiFor（ぼかしの幅）
// 線の見つけ方は動画の画面と同じ picture.js の lineArt（ぼかしの差で線を出す）を使い、グレーのざらつきは「しきい値」で白か黒にする
// print_page.js から使われる。ブラウザでは globals、テストでは require で読み込む
if (typeof require !== "undefined") {
  var { lineArt } = require("./picture.js");
  var { labelComponents } = require("./components.js");
}

// 線の量 少なめ／ふつう／多め（0・1・2）。lineArt の結果（白＝255）がこの値より暗い画素を黒にする。値が大きいほど薄い線も拾う＝線が増える
const LINE_AMOUNT_LIMITS = [110, 170, 215];
const LINE_REFERENCE_LONG_PX = 1000; // ぼかしの幅を決める基準の長い辺。動画の画面（約960px）で幅 1 と 4 になるように合わせた

/**
 * 画像の大きさに合わせたぼかしの幅を返す。大きな画像ほど幅を広げないと、線の細かさが変わってしまうため
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @returns {{fine:number, wide:number}} 細かいぼかしと広いぼかしの半径（px）。例：720×960 → { fine: 1, wide: 4 }
 */
function lineRadiiFor(width, height) {
  const scale = Math.max(width, height) / LINE_REFERENCE_LONG_PX;
  return { fine: Math.max(1, Math.round(scale)), wide: Math.max(4, Math.round(4 * scale)) };
}

/**
 * 小さな黒い点（ゴミ）を消す
 * @param {Uint8Array} mask 黒＝1・白＝0（この配列を直接書き換える）
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} minPixels これより小さい黒のかたまりは消す（画素数）
 * @returns {Uint8Array} 同じ配列（ゴミを消したあと）
 */
function removeSpecks(mask, width, height, minPixels) {
  const parts = labelComponents(mask, width, height, 1); // 黒のかたまりだけ数える（白い所は広くて遅いので）
  const erase = new Uint8Array(parts.count);
  for (let id = 0; id < parts.count; id++) {
    if (parts.areas[id] < minPixels) erase[id] = 1;
  }
  for (let p = 0; p < mask.length; p++) {
    const id = parts.ids[p];
    if (id >= 0 && erase[id] === 1) mask[p] = 0;
  }
  return mask;
}

/**
 * 写真（RGBA）から線の位置を作る。まだ太さはそろえていない（line_width.js の shapeLines で太さをそろえる）
 * @param {Uint8ClampedArray} rgba 写真の画素（RGBAの順）
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} amountIndex 線の量 0＝少なめ・1＝ふつう・2＝多め
 * @param {number} speckPixels これより小さい点は消す（画素数）
 * @returns {Uint8Array} 黒＝1・白＝0。灰色は無い
 */
function makeLineMask(rgba, width, height, amountIndex, speckPixels) {
  const radii = lineRadiiFor(width, height);
  const paper = lineArt(rgba, width, height, radii.fine, radii.wide);
  const index = Math.min(LINE_AMOUNT_LIMITS.length - 1, Math.max(0, amountIndex));
  const limit = LINE_AMOUNT_LIMITS[index];
  const mask = new Uint8Array(width * height);
  for (let p = 0; p < mask.length; p++) mask[p] = paper[p] < limit ? 1 : 0;
  return removeSpecks(mask, width, height, speckPixels);
}

if (typeof module !== "undefined") {
  module.exports = { LINE_AMOUNT_LIMITS, lineRadiiFor, removeSpecks, makeLineMask };
}
