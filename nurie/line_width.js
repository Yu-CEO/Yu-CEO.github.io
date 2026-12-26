// 線の太さをそろえる。黒い線を1画素の細い線（芯）まで細くしてから、決めた太さに太らせる。画面なし・計算だけ
// 主な関数：thinMask（細くする）／dilateMask（太らせる）／lineRadiusFor（太さ→太らせる半径）／shapeLines（細くして太らせるまとめ）
// print_page.js（印刷用のページを作る）から使われる。ブラウザでは globals、テストでは require で読み込む
// 元の線の太さは写真によってバラバラなので、いったん芯にそろえてから太らせると「太い約1mm／細い約0.4mm」が写真によらず守れる

const LINE_WIDTH_MM = { thick: 1.0, thin: 0.4 }; // 印刷して見える線の太さ（太い＝子ども向け／細い＝大人向け）
const THIN_MAX_ROUNDS = 12;                       // 細くする繰り返しの上限。元の線の太さは最大でも十数px のため

/**
 * 線の太さ（mm）を返す
 * @param {boolean} thick true＝太い／false＝細い
 * @returns {number} 太い＝1.0／細い＝0.4
 */
function lineWidthMm(thick) {
  return thick ? LINE_WIDTH_MM.thick : LINE_WIDTH_MM.thin;
}

/**
 * 太らせる半径（px）を決める。太さ＝半径×2＋1（芯の1画素に、まわり半径ぶんを足す）
 * @param {boolean} thick true＝太い／false＝細い
 * @param {number} pxPerMm 1mm あたりの画素数
 * @returns {number} 半径（px）。例：thick・7px/mm → 3（太さ7px＝1mm）／細い → 1（3px＝約0.43mm）
 */
function lineRadiusFor(thick, pxPerMm) {
  const targetPx = lineWidthMm(thick) * pxPerMm;
  return Math.max(0, Math.round((targetPx - 1) / 2));
}

/**
 * 黒い線を1画素の細い線に細くする（Zhang-Suen 法：外側から1画素ずつ削り、つながりは切らない方法）
 * @param {Uint8Array} mask 黒＝1・白＝0 の画素。長さ width×height（この関数は元の配列を書き換えず、新しい配列を返す）
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @returns {Uint8Array} 細くした画素
 */
function thinMask(mask, width, height) {
  const out = Uint8Array.from(mask);
  clearBorder(out, width, height); // 近くの8画素を調べるので、いちばん外側の1周は白にしておく
  let active = blackPositions(out); // 黒い画素の位置だけをたどる（白い所を毎回なめると遅いため）
  const removable = new Int32Array(active.length);
  for (let round = 0; round < THIN_MAX_ROUNDS; round++) {
    const removedA = thinOneStep(out, width, active, removable, 0);
    const removedB = thinOneStep(out, width, active, removable, 1);
    if (removedA + removedB === 0) break;
    active = active.filter((p) => out[p] === 1);
  }
  return out;
}

// 黒い画素の位置（y×width＋x）の一覧を返す
function blackPositions(mask) {
  let count = 0;
  for (let p = 0; p < mask.length; p++) count += mask[p];
  const positions = new Int32Array(count);
  let n = 0;
  for (let p = 0; p < mask.length; p++) {
    if (mask[p] === 1) positions[n++] = p;
  }
  return positions;
}

// いちばん外側の1周を白（0）にする。返すものなし
function clearBorder(mask, width, height) {
  for (let x = 0; x < width; x++) {
    mask[x] = 0;
    mask[(height - 1) * width + x] = 0;
  }
  for (let y = 0; y < height; y++) {
    mask[y * width] = 0;
    mask[y * width + width - 1] = 0;
  }
}

/**
 * 細くする1段階。消せる点を先に全部集めてから、まとめて消す（順番で結果が偏らないため）
 * @param {Uint8Array} mask 黒＝1・白＝0（この配列を直接書き換える）
 * @param {number} width 幅（px）
 * @param {Int32Array} active 黒い画素の位置の一覧（ここに載っている画素だけを調べる）
 * @param {Int32Array} removable 「消す点」の位置を一時的にためる入れ物（毎回使い回してメモリを節約する）
 * @param {number} step 0＝南東側から削る段／1＝北西側から削る段
 * @returns {number} 消した画素の数
 */
function thinOneStep(mask, width, active, removable, step) {
  let count = 0;
  for (let i = 0; i < active.length; i++) {
    const p = active[i];
    if (mask[p] === 1 && canRemove(mask, p, width, step)) removable[count++] = p;
  }
  for (let i = 0; i < count; i++) mask[removable[i]] = 0;
  return count;
}

/**
 * この黒い点を消してよいか（まわりの8画素を見る）。端や角の点だけを消し、線の途中や先端は残す
 * @param {Uint8Array} mask 黒＝1・白＝0
 * @param {number} p 調べる画素の位置（y×width＋x）
 * @param {number} width 幅（px）
 * @param {number} step 0か1（thinOneStep と同じ）
 * @returns {boolean} 消してよいなら true
 */
function canRemove(mask, p, width, step) {
  const north = mask[p - width], northEast = mask[p - width + 1], east = mask[p + 1], southEast = mask[p + width + 1];
  const south = mask[p + width], southWest = mask[p + width - 1], west = mask[p - 1], northWest = mask[p - width - 1];
  const blackCount = north + northEast + east + southEast + south + southWest + west + northWest;
  if (blackCount < 2 || blackCount > 6) return false;
  // 北から時計まわりに1周して、白→黒に変わる回数を数える。1回ならつながりを切らずに消せる（配列を作ると遅いので足し算で書く）
  const changes = turnsToBlack(north, northEast) + turnsToBlack(northEast, east) + turnsToBlack(east, southEast)
    + turnsToBlack(southEast, south) + turnsToBlack(south, southWest) + turnsToBlack(southWest, west)
    + turnsToBlack(west, northWest) + turnsToBlack(northWest, north);
  if (changes !== 1) return false;
  if (step === 0) return north * east * south === 0 && east * south * west === 0;
  return north * east * west === 0 && north * south * west === 0;
}

// 隣り合う2つの画素が「白→黒」なら 1、そうでなければ 0。返すのは数
function turnsToBlack(first, second) {
  return first === 0 && second === 1 ? 1 : 0;
}

/**
 * 黒い画素を、上下左右 radius 画素ぶん太らせる（四角い太らせ方）
 * @param {Uint8Array} mask 黒＝1・白＝0
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} radius 半径（px）。0 なら太らせない
 * @returns {Uint8Array} 太らせた画素（新しい配列）
 */
function dilateMask(mask, width, height, radius) {
  if (radius <= 0) return Uint8Array.from(mask);
  const wide = new Uint8Array(width * height);
  const prefix = new Int32Array(width + 1); // 横方向：行ごとの黒の累計で「範囲に黒があるか」を速く調べる
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) prefix[x + 1] = prefix[x] + mask[row + x];
    for (let x = 0; x < width; x++) {
      const from = Math.max(0, x - radius);
      const to = Math.min(width - 1, x + radius);
      wide[row + x] = prefix[to + 1] - prefix[from] > 0 ? 1 : 0;
    }
  }
  // 縦方向：列ごとの「窓の中の黒の数」を、行を進めながら足し引きして更新する（窓の高さが変わっても計算量は同じ）
  const out = new Uint8Array(width * height);
  const counts = new Int32Array(width);
  for (let r = 0; r <= Math.min(height - 1, radius); r++) {
    for (let x = 0; x < width; x++) counts[x] += wide[r * width + x];
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) out[y * width + x] = counts[x] > 0 ? 1 : 0;
    const addRow = y + radius + 1;
    const dropRow = y - radius;
    if (addRow < height) for (let x = 0; x < width; x++) counts[x] += wide[addRow * width + x];
    if (dropRow >= 0) for (let x = 0; x < width; x++) counts[x] -= wide[dropRow * width + x];
  }
  return out;
}

/**
 * 線を決めた太さにそろえる（細くして、太らせる）
 * @param {Uint8Array} mask 黒＝1・白＝0
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {boolean} thick true＝太い／false＝細い
 * @param {number} pxPerMm 1mm あたりの画素数
 * @returns {Uint8Array} 太さをそろえた画素
 */
function shapeLines(mask, width, height, thick, pxPerMm) {
  return dilateMask(thinMask(mask, width, height), width, height, lineRadiusFor(thick, pxPerMm));
}

if (typeof module !== "undefined") {
  module.exports = { LINE_WIDTH_MM, lineWidthMm, lineRadiusFor, thinMask, dilateMask, shapeLines };
}
