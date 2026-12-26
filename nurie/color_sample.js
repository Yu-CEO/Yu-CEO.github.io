// カラー見本：元の写真の色を小さくした見本（紙の右下に置く）を作る。画面なし・計算だけ
// 主な関数：makeSampleImage
// print_page.js から使われる。置く場所と大きさは paper.js が決める。ブラウザでは globals、テストでは require で読み込む

const SAMPLE_PX_PER_MM = 8; // 見本の細かさ。見本は小さいので線画より少し細かくして、印刷してもぼやけないようにする

/**
 * カラー見本の画素数を決める
 * @param {number} widthMm 見本の幅（mm）
 * @param {number} heightMm 見本の高さ（mm）
 * @returns {{width:number, height:number}} 画素数。例：40×30mm → 320×240
 */
function sampleSizePx(widthMm, heightMm) {
  const width = Math.max(1, Math.round(widthMm * SAMPLE_PX_PER_MM));
  const height = Math.max(1, Math.round(heightMm * SAMPLE_PX_PER_MM));
  return { width, height };
}

/**
 * 写真を小さくして、色だけ（RGB）を取り出す。まわりの画素の平均をとって縮める
 * @param {Uint8ClampedArray} rgba 元の写真の画素（RGBA）
 * @param {number} width 元の幅（px）
 * @param {number} height 元の高さ（px）
 * @param {number} outWidth 見本の幅（px）
 * @param {number} outHeight 見本の高さ（px）
 * @returns {Uint8Array} 見本の画素（R,G,B の順・長さ outWidth×outHeight×3）
 */
function makeSampleImage(rgba, width, height, outWidth, outHeight) {
  const out = new Uint8Array(outWidth * outHeight * 3);
  for (let oy = 0; oy < outHeight; oy++) {
    const y0 = Math.floor((oy * height) / outHeight);
    const y1 = Math.max(y0 + 1, Math.floor(((oy + 1) * height) / outHeight));
    for (let ox = 0; ox < outWidth; ox++) {
      const x0 = Math.floor((ox * width) / outWidth);
      const x1 = Math.max(x0 + 1, Math.floor(((ox + 1) * width) / outWidth));
      const average = averageColor(rgba, width, x0, x1, y0, y1);
      const o = (oy * outWidth + ox) * 3;
      out[o] = average[0];
      out[o + 1] = average[1];
      out[o + 2] = average[2];
    }
  }
  return out;
}

// 四角い範囲の色の平均（[r,g,b]）
function averageColor(rgba, width, x0, x1, y0, y1) {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      r += rgba[i];
      g += rgba[i + 1];
      b += rgba[i + 2];
      n++;
    }
  }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
}

if (typeof module !== "undefined") {
  module.exports = { sampleSizePx, makeSampleImage };
}
