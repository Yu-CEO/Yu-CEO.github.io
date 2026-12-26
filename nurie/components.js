// つながった同じ値の点のかたまり（連結成分）に番号をつける。画面なし・計算だけ
// 主な関数：labelComponents
// print_lineart.js（小さな点のゴミを消す）・number_areas.js（数字つきの領域を数える）から使われる。ブラウザでは globals、テストでは require で読み込む

/**
 * 上下左右につながっていて同じ値の点を、1つのかたまりとして番号（0から）をつける
 * @param {Uint8Array} values 画素ごとの値（白黒なら 0／1、色の番号なら 0〜23）。長さ width×height
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @param {number} [onlyValue] 指定すると、この値のかたまりだけを数える（ほかの値の画素は ids が -1 のまま）。白黒で「黒だけ」を数えるときに、広い白い所をたどらずに済んで速い
 * @returns {{ids:Int32Array, count:number, areas:Int32Array, firstPixel:Int32Array}}
 *   ids＝各画素のかたまり番号／count＝かたまりの数／areas＝各かたまりの画素数／firstPixel＝各かたまりで最初に見つけた画素の位置
 */
function labelComponents(values, width, height, onlyValue) {
  const total = width * height;
  const ids = new Int32Array(total).fill(-1);
  const stack = new Int32Array(total); // 見つけた画素は1回しか入れないので、total個あれば足りる
  const areaList = [];
  const firstList = [];
  for (let start = 0; start < total; start++) {
    if (ids[start] !== -1) continue;
    if (onlyValue !== undefined && values[start] !== onlyValue) continue;
    const id = areaList.length;
    areaList.push(fillFrom(start, id, values, ids, stack, width, height));
    firstList.push(start);
  }
  return { ids, count: areaList.length, areas: Int32Array.from(areaList), firstPixel: Int32Array.from(firstList) };
}

/**
 * start から、同じ値でつながっている点を全部 id にする（塗りつぶし）。スタックは配列の再利用で、画素ごとに配列を作らない（遅くなるため）
 * @returns {number} 塗りつぶした画素の数
 */
function fillFrom(start, id, values, ids, stack, width, height) {
  const value = values[start];
  const lastRowStart = (height - 1) * width;
  let top = 0;
  stack[top++] = start;
  ids[start] = id;
  let area = 0;
  while (top > 0) {
    const p = stack[--top];
    area++;
    const x = p % width;
    let q = p - 1; // 左
    if (x > 0 && ids[q] === -1 && values[q] === value) { ids[q] = id; stack[top++] = q; }
    q = p + 1; // 右
    if (x < width - 1 && ids[q] === -1 && values[q] === value) { ids[q] = id; stack[top++] = q; }
    q = p - width; // 上
    if (p >= width && ids[q] === -1 && values[q] === value) { ids[q] = id; stack[top++] = q; }
    q = p + width; // 下
    if (p < lastRowStart && ids[q] === -1 && values[q] === value) { ids[q] = id; stack[top++] = q; }
  }
  return area;
}

if (typeof module !== "undefined") {
  module.exports = { labelComponents };
}
