// 録画した mp4 の「長さ」の情報を直す。iPhone の Safari で録画すると、中身は約9秒なのに長さが数時間と書かれることがある（12-01 CEO報告）
// 主な関数：fixMp4Duration（長さの情報を本当の秒数に書き直す）
// recorder.js から使われる。ブラウザでは globals として、テストでは require で読み込む
// mp4 は「箱（ボックス）」の入れ子。長さは moov の中の mvhd（全体）・tkhd（トラック）・mdhd（トラックの中身）・mehd（分割録画）・elst（再生する区間）に書いてある

const MP4_FIX = {
  CONTAINERS: ["moov", "trak", "mdia", "mvex", "edts"], // 中に箱を持つ箱（この中も探す）
  TOO_LONG: 3                                    // 本当の秒数のこの倍より長い長さを「壊れている」とみなす
};

/**
 * 箱の並びを読み、1つずつ fn(type, start, headerSize, end) に渡す。containers の中にも入る
 * @param {DataView} view mp4 全体
 * @param {number} from 読み始める位置
 * @param {number} to 読み終わる位置
 * @param {Function} fn 箱ごとに呼ぶ関数
 */
function walkBoxes(view, from, to, fn) {
  let at = from;
  while (at + 8 <= to) {
    let size = view.getUint32(at);
    const type = String.fromCharCode(view.getUint8(at + 4), view.getUint8(at + 5), view.getUint8(at + 6), view.getUint8(at + 7));
    let header = 8;
    if (size === 1) { size = Number(view.getBigUint64(at + 8)); header = 16; } // 大きい箱は64ビットで大きさを書く
    if (size === 0) size = to - at;                                            // 0 は「最後まで」
    if (size < header || at + size > to) return;                               // 壊れた箱：ここでやめる
    fn(type, at, header, at + size);
    if (MP4_FIX.CONTAINERS.includes(type)) walkBoxes(view, at + header, at + size, fn);
    at += size;
  }
}

/**
 * 長さの欄を、壊れているときだけ本当の秒数に書き直す
 * @param {DataView} view mp4 全体
 * @param {number} at 長さの欄の位置
 * @param {boolean} wide 64ビットの欄か（version 1）
 * @param {number} timescale 1秒をいくつに分けて数えるか
 * @param {number} seconds 本当の秒数
 * @returns {boolean} 書き直したか
 */
function fixField(view, at, wide, timescale, seconds) {
  if (!timescale) return false;
  const now = wide ? Number(view.getBigUint64(at)) : view.getUint32(at);
  const broken = now / timescale > seconds * MP4_FIX.TOO_LONG;
  if (!broken) return false;
  const fixed = Math.round(seconds * timescale);
  if (wide) view.setBigUint64(at, BigInt(fixed)); else view.setUint32(at, Math.min(fixed, 0xFFFFFFFF));
  return true;
}

/**
 * mp4 の長さの情報を、本当の秒数に直す（正しく書かれている欄はそのまま）
 * @param {Uint8Array} bytes 録画した mp4
 * @param {number} seconds 本当の録画時間（秒）
 * @returns {{bytes: Uint8Array, fixed: number}} 直した mp4（コピー）と、書き直した欄の数
 */
function fixMp4Duration(bytes, seconds) {
  const out = new Uint8Array(bytes);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  let movieScale = 0;
  let fixed = 0;
  walkBoxes(view, 0, out.byteLength, (type, start, header, end) => {
    const body = start + header;           // version（1バイト）と flags（3バイト）から始まる
    if (body + 4 > end) return;
    const wide = view.getUint8(body) === 1;
    const t = wide ? 8 : 4;                // 作成・更新の日時の欄の大きさ
    if (type === "mvhd" || type === "mdhd") {
      const scaleAt = body + 4 + t * 2;
      if (scaleAt + 4 + t > end) return;
      const scale = view.getUint32(scaleAt);
      if (type === "mvhd") movieScale = scale;
      if (fixField(view, scaleAt + 4, wide, scale, seconds)) fixed++;
    } else if (type === "tkhd") {          // tkhd と mehd は mvhd の timescale で数える（mvhd は先に出てくる）
      const durAt = body + 4 + t * 2 + 8;  // 日時2つ・トラック番号・予約の後
      if (durAt + t <= end && fixField(view, durAt, wide, movieScale, seconds)) fixed++;
    } else if (type === "mehd") {
      if (body + 4 + t <= end && fixField(view, body + 4, wide, movieScale, seconds)) fixed++;
    } else if (type === "elst") {          // 再生する区間の一覧。各区間の長さも mvhd の timescale で数える
      const count = body + 8 <= end ? view.getUint32(body + 4) : 0;
      for (let k = 0, at = body + 8; k < count && at + t * 2 + 4 <= end; k++, at += t * 2 + 4) {
        if (fixField(view, at, wide, movieScale, seconds)) fixed++;
      }
    }
  });
  return { bytes: out, fixed };
}

if (typeof module !== "undefined") module.exports = { fixMp4Duration, MP4_FIX };
