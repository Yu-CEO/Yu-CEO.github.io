// PDF に入れる画像のデータを作る：白黒を1画素1ビットに詰める／同じ値が続く所を短くする（ランレングス圧縮）。画面なし・計算だけ
// 主な関数：packMaskToBits／runLengthEncode
// pdf_writer.js から使われる。外部のライブラリを使わずに PDF を作るため、いちばん単純で、どの PDF ビューアでも読める圧縮（RunLengthDecode）を使う
// ブラウザでは globals、テストでは require で読み込む

/**
 * 黒＝1・白＝0 の画素を、PDF の白黒画像（1ビット）の並びにする。PDF では 0＝黒・1＝白。1行は8の倍数ビットに切り上げる
 * @param {Uint8Array} mask 黒＝1・白＝0。長さ width×height
 * @param {number} width 幅（px）
 * @param {number} height 高さ（px）
 * @returns {Uint8Array} 詰めたデータ。長さ ceil(width/8)×height
 */
function packMaskToBits(mask, width, height) {
  const rowBytes = Math.ceil(width / 8);
  const out = new Uint8Array(rowBytes * height).fill(255); // まず全部白（1）にして、黒の所だけ0にする
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x] === 1) out[y * rowBytes + (x >> 3)] &= ~(0x80 >> (x & 7));
    }
  }
  return out;
}

/**
 * ランレングス圧縮（PDF の RunLengthDecode）。同じ値が3つ以上続く所は「値と回数」、それ以外はそのまま並べる
 * 約束：先頭の1バイト n が 0〜127 なら次の n+1 バイトをそのまま、129〜255 なら次の1バイトを 257−n 回くり返し、128 で終わり
 * @param {Uint8Array} bytes 元のデータ
 * @returns {Uint8Array} 圧縮したデータ（最後に 128 つき）
 */
function runLengthEncode(bytes) {
  const out = [];
  let i = 0;
  while (i < bytes.length) {
    let run = 1;
    while (i + run < bytes.length && run < 128 && bytes[i + run] === bytes[i]) run++;
    if (run >= 3) {
      out.push(257 - run, bytes[i]);
      i += run;
    } else {
      const start = i;
      i += run;
      while (i < bytes.length && i - start < 128 && !startsRun(bytes, i)) i++;
      out.push(i - start - 1);
      for (let k = start; k < i; k++) out.push(bytes[k]);
    }
  }
  out.push(128);
  return Uint8Array.from(out);
}

// 位置 i から、同じ値が3つ以上続くか
function startsRun(bytes, i) {
  return i + 2 < bytes.length && bytes[i] === bytes[i + 1] && bytes[i] === bytes[i + 2];
}

if (typeof module !== "undefined") {
  module.exports = { packMaskToBits, runLengthEncode };
}
