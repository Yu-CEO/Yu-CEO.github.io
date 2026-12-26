// 写真の色を 8／16／24 色にまとめる（数字つき塗り絵の下ごしらえ）。画面なし・計算だけ
// 主な関数：quantizeColors（色の番号の地図とパレットを返す）／kMeans（色を近いものどうしでまとめる）
// 考え方は picture.js の regions（平均に寄せてくり返す）と同じで、位置ではなく「色だけ」に使う
// print_page.js から使われる。ブラウザでは globals、テストでは require で読み込む
if (typeof require !== "undefined") {
  var { blur } = require("./picture.js");
}

const COLOR_SAMPLE_TARGET = 6000; // 色をまとめる計算に使う画素の数（全部使うと遅いので間引く）
const COLOR_KMEANS_ROUNDS = 6;    // 「平均に寄せる」くり返しの回数
const COLOR_SMOOTH_RADIUS = 3;    // 色をまとめる前のぼかし（px）。ノイズで細かい領域が増えるのを防ぐ
const COLOR_RANDOM_SEED = 20261226; // 毎回同じ結果にするための乱数の種
const COLOR_TABLE_BITS = 5;         // 色の表は、各色（0〜255）を上位5ビット＝32段階にして引く（32×32×32＝32,768通り）
const COLOR_TABLE_SIZE = 1 << COLOR_TABLE_BITS;               // 32
const COLOR_TABLE_STEP = 256 / COLOR_TABLE_SIZE;              // 1段階あたりの色の幅（8）
const COLOR_TABLE_SHIFT = 8 - COLOR_TABLE_BITS;               // 色を段階にするときのビットずらし（3）
const COLOR_TABLE_CENTER = COLOR_TABLE_STEP / 2;              // 段階の真ん中の色（4）。その段階を代表させるため

/**
 * 乱数（種から決まる列）を返す関数を作る。同じ写真・同じ設定なら同じ塗り絵になるように、Math.random は使わない
 * 中身は mulberry32（よく使われる短い乱数の作り方）をそのまま書いたもの。0x6D2B79F5 や 15・7・61・14 はその決まった値で、意味を変えない
 * @param {number} seed 乱数の種（同じ種なら同じ列）
 * @returns {function(): number} 呼ぶたびに 0以上1未満の数を返す関数
 */
function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 2つの色（3つの数の並び）の近さ。小さいほど似ている
function colorDistance(samples, index, center) {
  const dr = samples[index] - center[0];
  const dg = samples[index + 1] - center[1];
  const db = samples[index + 2] - center[2];
  return dr * dr + dg * dg + db * db;
}

// はじめの代表色を選ぶ（すでに選んだ色から遠い色ほど選ばれやすい。kmeans++ という選び方）
function pickFirstCenters(samples, count, random) {
  const total = samples.length / 3;
  const first = Math.floor(random() * total) * 3;
  const centers = [[samples[first], samples[first + 1], samples[first + 2]]];
  const nearest = new Float64Array(total).fill(Infinity);
  while (centers.length < count) {
    const last = centers[centers.length - 1];
    let sum = 0;
    for (let i = 0; i < total; i++) {
      nearest[i] = Math.min(nearest[i], colorDistance(samples, i * 3, last));
      sum += nearest[i];
    }
    let target = random() * sum;
    let chosen = total - 1;
    for (let i = 0; i < total; i++) {
      target -= nearest[i];
      if (target <= 0) { chosen = i; break; }
    }
    centers.push([samples[chosen * 3], samples[chosen * 3 + 1], samples[chosen * 3 + 2]]);
  }
  return centers;
}

/**
 * 色を count 個の代表色にまとめる（平均に寄せるのを数回くり返す）
 * @param {Float32Array} samples 間引いた色（R,G,B の順）
 * @param {number} count 代表色の数
 * @returns {number[][]} 代表色のリスト（[r,g,b]）。明るさの暗い順
 */
function kMeans(samples, count) {
  const total = samples.length / 3;
  const random = makeRandom(COLOR_RANDOM_SEED);
  let centers = pickFirstCenters(samples, Math.min(count, total), random);
  for (let round = 0; round < COLOR_KMEANS_ROUNDS; round++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < total; i++) {
      const k = nearestCenter(samples, i * 3, centers);
      sums[k][0] += samples[i * 3];
      sums[k][1] += samples[i * 3 + 1];
      sums[k][2] += samples[i * 3 + 2];
      sums[k][3]++;
    }
    centers = centers.map((center, k) => averageOf(sums[k], center));
  }
  return centers.sort((a, b) => brightnessOf(a) - brightnessOf(b));
}

// 合計 [R, G, B, 個数] から平均の色を返す。1つも入っていなければ元の代表色のまま
function averageOf(sum, fallback) {
  if (sum[3] === 0) return fallback;
  return [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]];
}

// 一番近い代表色の番号
function nearestCenter(samples, index, centers) {
  let best = 0;
  let bestDistance = Infinity;
  for (let k = 0; k < centers.length; k++) {
    const distance = colorDistance(samples, index, centers[k]);
    if (distance < bestDistance) { bestDistance = distance; best = k; }
  }
  return best;
}

// 色の明るさ（人の目の感じ方に近い重みづけ）
function brightnessOf(color) {
  return color[0] * 0.3 + color[1] * 0.59 + color[2] * 0.11;
}

/**
 * 写真の色を count 色にまとめた「色の番号の地図」を作る
 * @param {Uint8ClampedArray} rgba 写真の画素（RGBA）
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} colorCount 色の数（8・16・24）
 * @returns {{labels:Uint8Array, palette:number[][]}} labels＝画素ごとの色の番号（0〜count-1）／palette＝番号ごとの代表色[r,g,b]（暗い順）
 */
function quantizeColors(rgba, width, height, colorCount) {
  const total = width * height;
  const channels = [0, 1, 2].map((c) => {
    const plane = new Float32Array(total);
    for (let p = 0; p < total; p++) plane[p] = rgba[p * 4 + c];
    return blur(plane, width, height, COLOR_SMOOTH_RADIUS);
  });
  const step = Math.max(1, Math.floor(total / COLOR_SAMPLE_TARGET));
  const samples = new Float32Array(Math.ceil(total / step) * 3);
  for (let p = 0, n = 0; p < total; p += step, n++) {
    samples[n * 3] = channels[0][p];
    samples[n * 3 + 1] = channels[1][p];
    samples[n * 3 + 2] = channels[2][p];
  }
  const palette = kMeans(samples, colorCount);
  const table = buildColorTable(palette);
  const labels = new Uint8Array(total);
  for (let p = 0; p < total; p++) labels[p] = table[tableIndex(channels[0][p], channels[1][p], channels[2][p])];
  return { labels, palette: palette.map((c) => c.map(Math.round)) };
}

// 色（0〜255）を 32×32×32 の表の位置にする（各色を8刻みにして、近い代表色を事前に調べておくため）
function tableIndex(r, g, b) {
  const red = r >> COLOR_TABLE_SHIFT;
  const green = g >> COLOR_TABLE_SHIFT;
  const blue = b >> COLOR_TABLE_SHIFT;
  return (red << (COLOR_TABLE_BITS * 2)) | (green << COLOR_TABLE_BITS) | blue;
}

// 32×32×32 の表を作る：表の位置ごとに、いちばん近い代表色の番号を入れる（画素ごとに全部と比べると遅いため）
function buildColorTable(palette) {
  const table = new Uint8Array(COLOR_TABLE_SIZE * COLOR_TABLE_SIZE * COLOR_TABLE_SIZE);
  const probe = new Float32Array(3);
  for (let r = 0; r < COLOR_TABLE_SIZE; r++) {
    for (let g = 0; g < COLOR_TABLE_SIZE; g++) {
      for (let b = 0; b < COLOR_TABLE_SIZE; b++) {
        probe[0] = r * COLOR_TABLE_STEP + COLOR_TABLE_CENTER;
        probe[1] = g * COLOR_TABLE_STEP + COLOR_TABLE_CENTER;
        probe[2] = b * COLOR_TABLE_STEP + COLOR_TABLE_CENTER;
        table[tableIndex(probe[0], probe[1], probe[2])] = nearestCenter(probe, 0, palette);
      }
    }
  }
  return table;
}

/**
 * 画像を縦横それぞれ半分にする（2×2画素の平均）。数字つきの領域づくりは重いので、半分の大きさで行うために使う
 * @param {Uint8ClampedArray} rgba 元の画素（RGBA）
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @returns {{rgba:Uint8ClampedArray, width:number, height:number}} 半分の画像（奇数のときは切り上げ。はしは見えている画素だけで平均）
 */
function halveImage(rgba, width, height) {
  const halfWidth = Math.ceil(width / 2);
  const halfHeight = Math.ceil(height / 2);
  const out = new Uint8ClampedArray(halfWidth * halfHeight * 4);
  for (let y = 0; y < halfHeight; y++) {
    for (let x = 0; x < halfWidth; x++) {
      const o = (y * halfWidth + x) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = averageOfBlock(rgba, width, height, x * 2, y * 2, c);
    }
  }
  return { rgba: out, width: halfWidth, height: halfHeight };
}

// 2×2 の範囲（はみ出す所は除く）の、1つの色の平均
function averageOfBlock(rgba, width, height, x0, y0, channel) {
  let sum = 0;
  let count = 0;
  for (let y = y0; y < Math.min(height, y0 + 2); y++) {
    for (let x = x0; x < Math.min(width, x0 + 2); x++) {
      sum += rgba[(y * width + x) * 4 + channel];
      count++;
    }
  }
  return sum / count;
}

if (typeof module !== "undefined") {
  module.exports = { halveImage, quantizeColors, kMeans, brightnessOf };
}
