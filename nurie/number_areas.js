// 数字つき塗り絵の「領域」を作る：同じ色でつながった所を1つの領域にし、小さすぎる領域は隣にまとめ、番号を置く場所と境目の線を返す。画面なし・計算だけ
// 主な関数：buildNumberAreas
// 考え方：各領域の「いちばん内側の点」（境目から最も遠い点）に番号を置く。その点から境目までが minRadiusPx より近い領域は、番号が読めないので隣にまとめる
// print_page.js から使われる。ブラウザでは globals、テストでは require で読み込む
if (typeof require !== "undefined") {
  var { labelComponents } = require("./components.js");
}

const AREA_MAX_ROUNDS = 6;         // 「小さい領域を隣にまとめる」のくり返しの上限
const DISTANCE_UNIT = 3;           // 距離の計算（チャンファー法）で 1画素＝3 として整数で扱う（斜めは4）
const DISTANCE_DIAGONAL = 4;
const DISTANCE_FAR = 60000;        // まだ境目が見つかっていない印（Uint16 に入る大きな値）

/**
 * 各画素から、領域の境目（別の領域との境）までの距離を求める。紙のふちも境目として数える（番号がはみ出さないため）
 * @param {Int32Array} ids 画素ごとの領域番号
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @returns {Uint16Array} 距離（1画素＝3）
 */
function distanceToBoundary(ids, width, height) {
  const dist = new Uint16Array(width * height).fill(DISTANCE_FAR);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const id = ids[p];
      const differs = (x > 0 && ids[p - 1] !== id) || (x < width - 1 && ids[p + 1] !== id)
        || (y > 0 && ids[p - width] !== id) || (y < height - 1 && ids[p + width] !== id);
      if (differs) dist[p] = 0;
      else if (x === 0 || y === 0 || x === width - 1 || y === height - 1) dist[p] = DISTANCE_UNIT;
    }
  }
  for (let y = 0; y < height; y++) { // 左上から右下へ
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      let d = dist[p];
      if (x > 0) d = Math.min(d, dist[p - 1] + DISTANCE_UNIT);
      if (y > 0) d = Math.min(d, dist[p - width] + DISTANCE_UNIT);
      if (x > 0 && y > 0) d = Math.min(d, dist[p - width - 1] + DISTANCE_DIAGONAL);
      if (x < width - 1 && y > 0) d = Math.min(d, dist[p - width + 1] + DISTANCE_DIAGONAL);
      dist[p] = d;
    }
  }
  for (let y = height - 1; y >= 0; y--) { // 右下から左上へ
    for (let x = width - 1; x >= 0; x--) {
      const p = y * width + x;
      let d = dist[p];
      if (x < width - 1) d = Math.min(d, dist[p + 1] + DISTANCE_UNIT);
      if (y < height - 1) d = Math.min(d, dist[p + width] + DISTANCE_UNIT);
      if (x < width - 1 && y < height - 1) d = Math.min(d, dist[p + width + 1] + DISTANCE_DIAGONAL);
      if (x > 0 && y < height - 1) d = Math.min(d, dist[p + width - 1] + DISTANCE_DIAGONAL);
      dist[p] = d;
    }
  }
  return dist;
}

/**
 * 領域ごとに「境目から一番遠い点」を探す
 * @param {Int32Array} ids 画素ごとの領域番号
 * @param {Uint16Array} dist distanceToBoundary の結果
 * @param {number} count 領域の数
 * @returns {{depth:Uint16Array, position:Int32Array}} depth＝その距離（1画素＝3）／position＝その点の位置（y×width＋x）
 */
function deepestPoints(ids, dist, count) {
  const depth = new Uint16Array(count);
  const position = new Int32Array(count);
  for (let p = 0; p < ids.length; p++) {
    const id = ids[p];
    if (dist[p] > depth[id]) { depth[id] = dist[p]; position[id] = p; }
  }
  return { depth, position };
}

/**
 * となりあう領域の組と、接している長さ（画素数）を数える
 * @param {Int32Array} ids 画素ごとの領域番号
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} count 領域の数（キーを作るのに使う）
 * @returns {Map<number, number>} キー＝小さい番号×領域の数＋大きい番号、値＝接している長さ
 */
function countNeighbors(ids, width, height, count) {
  const pairs = new Map();
  const add = (a, b) => {
    if (a === b) return;
    const key = a < b ? a * count + b : b * count + a;
    pairs.set(key, (pairs.get(key) || 0) + 1);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (x < width - 1) add(ids[p], ids[p + 1]);
      if (y < height - 1) add(ids[p], ids[p + width]);
    }
  }
  return pairs;
}

// 組の一覧から「領域ごとのとなりのリスト」を作る。返すのは [{other, length}, ...] の配列の配列
function neighborLists(pairs, count) {
  const lists = Array.from({ length: count }, () => []);
  for (const [key, length] of pairs) {
    const small = Math.floor(key / count);
    const large = key % count;
    lists[small].push({ other: large, length });
    lists[large].push({ other: small, length });
  }
  return lists;
}

// 領域の「親」をたどる（まとめた先の領域を探す）
function findRoot(parent, id) {
  let root = id;
  while (parent[root] !== root) root = parent[root];
  while (parent[id] !== root) { const next = parent[id]; parent[id] = root; id = next; }
  return root;
}

/**
 * 小さい領域を、いちばん長く接している隣にまとめる。そのあと、同じ色どうしで隣り合った領域もつなげる
 * @param {Int32Array} ids 画素ごとの領域番号
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} count 領域の数
 * @param {Uint8Array} regionColor 領域ごとの色の番号
 * @param {number[]} smallIds まとめたい領域の番号（小さい順）
 * @returns {{ids:Int32Array, count:number, regionColor:Uint8Array}} 番号をつけ直した結果
 */
function mergeSmallAreas(ids, width, height, count, regionColor, smallIds) {
  const pairs = countNeighbors(ids, width, height, count);
  const lists = neighborLists(pairs, count);
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  for (const id of smallIds) {
    const root = findRoot(parent, id);
    if (root !== id) continue; // すでに別の領域にまとめられた
    const best = lists[id]
      .filter((n) => findRoot(parent, n.other) !== root)
      .sort((a, b) => b.length - a.length)[0];
    if (best) parent[root] = findRoot(parent, best.other);
  }
  for (const key of pairs.keys()) { // まとめた結果、同じ色どうしが隣り合ったらひとつにする
    const a = findRoot(parent, Math.floor(key / count));
    const b = findRoot(parent, key % count);
    if (a !== b && regionColor[a] === regionColor[b]) parent[a] = b;
  }
  return compactAreas(ids, count, regionColor, parent);
}

// まとめたあとの領域に 0 から番号をつけ直す
function compactAreas(ids, count, regionColor, parent) {
  const newIndex = new Int32Array(count).fill(-1);
  const colors = [];
  for (let id = 0; id < count; id++) {
    const root = findRoot(parent, id);
    if (newIndex[root] === -1) { newIndex[root] = colors.length; colors.push(regionColor[root]); }
  }
  const newIds = new Int32Array(ids.length);
  for (let p = 0; p < ids.length; p++) newIds[p] = newIndex[findRoot(parent, ids[p])];
  return { ids: newIds, count: colors.length, regionColor: Uint8Array.from(colors) };
}

// 領域の境目を黒（1）にした地図を作る（右か下の隣が別の領域なら、その画素が境目）
function boundaryMask(ids, width, height) {
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const differsRight = x < width - 1 && ids[p] !== ids[p + 1];
      const differsDown = y < height - 1 && ids[p] !== ids[p + width];
      if (differsRight || differsDown) mask[p] = 1;
    }
  }
  return mask;
}

/**
 * 色の番号の地図から、数字つき塗り絵の領域・番号の位置・境目の線を作る
 * @param {Uint8Array} colorLabels 画素ごとの色の番号（color_steps.js の labels）
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} minRadiusPx 番号が読めるのに必要な「境目までの距離」（px）。これより狭い領域は隣にまとめる
 * @returns {{boundary:Uint8Array, labels:{x:number,y:number,color:number}[]}}
 *   boundary＝境目の線（黒＝1）／labels＝領域ごとの番号の位置（x,y は px）と、その領域の色の番号
 */
function buildNumberAreas(colorLabels, width, height, minRadiusPx) {
  const parts = labelComponents(colorLabels, width, height);
  let state = { ids: parts.ids, count: parts.count, regionColor: Uint8Array.from(parts.firstPixel, (p) => colorLabels[p]) };
  const minDepth = minRadiusPx * DISTANCE_UNIT;
  for (let round = 0; ; round++) {
    const dist = distanceToBoundary(state.ids, width, height);
    const deepest = deepestPoints(state.ids, dist, state.count);
    const smallIds = [];
    for (let id = 0; id < state.count; id++) if (deepest.depth[id] < minDepth) smallIds.push(id);
    if (smallIds.length === 0 || round >= AREA_MAX_ROUNDS || state.count === 1) {
      return {
        boundary: boundaryMask(state.ids, width, height),
        labels: Array.from({ length: state.count }, (_, id) => ({
          x: deepest.position[id] % width, y: Math.floor(deepest.position[id] / width), color: state.regionColor[id],
        })),
      };
    }
    smallIds.sort((a, b) => deepest.depth[a] - deepest.depth[b]);
    state = mergeSmallAreas(state.ids, width, height, state.count, state.regionColor, smallIds);
  }
}

/**
 * 小さい地図（境目の線）を、縦横2倍の大きさに引き伸ばす（1画素を2×2にする）
 * @param {Uint8Array} mask 小さい地図（黒＝1）
 * @param {number} smallWidth 小さい地図の幅
 * @param {number} smallHeight 小さい地図の高さ
 * @param {number} width 引き伸ばしたあとの幅（smallWidth×2 か、1つ少ない値）
 * @param {number} height 引き伸ばしたあとの高さ
 * @returns {Uint8Array} 大きい地図
 */
function doubleMask(mask, smallWidth, smallHeight, width, height) {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const smallRow = Math.min(smallHeight - 1, y >> 1) * smallWidth;
    for (let x = 0; x < width; x++) out[y * width + x] = mask[smallRow + Math.min(smallWidth - 1, x >> 1)];
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { doubleMask, distanceToBoundary, buildNumberAreas };
}
