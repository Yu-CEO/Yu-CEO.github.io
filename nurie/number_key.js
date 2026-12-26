// 数字つき塗り絵の「番号と色の見本表」を作る。画面なし・計算だけ
// 主な関数：makeNumbering
// 使われている色だけに、暗い色から 1, 2, 3… と番号をつける（使わない色の番号は出さないので、番号の種類は色の数以下になる）
// print_page.js から使われる。ブラウザでは globals、テストでは require で読み込む

/**
 * 使われている色に番号をつける
 * @param {{x:number,y:number,color:number}[]} labels 領域ごとの番号の位置と色の番号（number_areas.js の labels）
 * @param {number[][]} palette 色の番号ごとの代表色[r,g,b]（暗い順）
 * @returns {{numberOf:Map<number,number>, key:{number:number, rgb:number[]}[]}}
 *   numberOf＝色の番号→表示する番号／key＝見本表の中身（番号の小さい順）
 */
function makeNumbering(labels, palette) {
  const used = new Set();
  for (const label of labels) used.add(label.color);
  const colorIndexes = [...used].sort((a, b) => a - b);
  const numberOf = new Map();
  const key = [];
  colorIndexes.forEach((colorIndex, i) => {
    numberOf.set(colorIndex, i + 1);
    key.push({ number: i + 1, rgb: palette[colorIndex] });
  });
  return { numberOf, key };
}

if (typeof module !== "undefined") {
  module.exports = { makeNumbering };
}
