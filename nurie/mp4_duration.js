// 録画した mp4 の「長さ」の情報を直す。iPhone の Safari で録画すると、中身は約9秒なのに長さが数時間と書かれることがある（12-01 に報告された不具合）
// 主な関数：fixMp4Duration（長さの情報を本当の秒数に書き直す）
// recorder.js から使われる。ブラウザでは globals として、テストでは require で読み込む
// mp4 は「箱（ボックス）」の入れ子。長さは moov の中の mvhd（全体）・tkhd（トラック）・mdhd（トラックの中身）・mehd（分割録画）・elst（再生する区間）に書いてある

const MP4_FIX = {
  CONTAINERS: ["moov", "trak", "mdia", "mvex", "edts", "moof", "traf"], // 中に箱を持つ箱（この中も探す）。moof・traf＝分割して書かれた mp4 の断片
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
  let fixed = fixSampleDurations(out) + shiftToZero(out); // 先にマイナスのコマの長さと開始時刻を直す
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

/**
 * 分割して書かれた mp4 で、時刻が0秒から始まるように直す（iPhone は端末の起動からの時刻で書くことがあり、長さが約2千時間と出た。12-01）
 * 各断片（moof）の開始時刻（tfdt）から、いちばん早いトラックの開始時刻をひく。トラック同士の時間差（音と絵のずれ）はそのまま
 * @param {Uint8Array} bytes mp4（この中を直接書き直す）
 * @returns {number} 書き直した開始時刻の数
 */
function shiftToZero(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const scales = {};   // トラック番号 → 1秒をいくつに分けて数えるか
  const firsts = {};   // トラック番号 → 最初の開始時刻
  const spots = [];    // 開始時刻の欄 {at, wide, track}
  let track = 0;
  walkBoxes(view, 0, bytes.byteLength, (type, start, header, end) => {
    const body = start + header;
    if (body + 8 > end) return;
    const wide = view.getUint8(body) === 1;
    const t = wide ? 8 : 4;
    if (type === "tkhd" && body + 4 + t * 2 + 4 <= end) track = view.getUint32(body + 4 + t * 2);
    else if (type === "mdhd" && body + 4 + t * 2 + 4 <= end) scales[track] = view.getUint32(body + 4 + t * 2);
    else if (type === "tfhd") track = view.getUint32(body + 4);
    else if (type === "tfdt" && body + 4 + t <= end) {
      const at = body + 4;
      const time = wide ? Number(view.getBigUint64(at)) : view.getUint32(at);
      if (!(track in firsts)) firsts[track] = time;
      spots.push({ at, wide, track });
    }
  });
  const tracks = Object.keys(firsts).filter((k) => scales[k]);
  if (!tracks.length) return 0;
  const startSec = Math.min(...tracks.map((k) => firsts[k] / scales[k])); // いちばん早いトラックの開始（秒）
  if (startSec < 1) return 0;                                              // もう0秒近くから始まっている
  let fixed = 0;
  for (const { at, wide, track: k } of spots) {
    if (!scales[k]) continue;
    const minus = Math.round(startSec * scales[k]);
    const now = wide ? Number(view.getBigUint64(at)) : view.getUint32(at);
    const next = Math.max(0, now - minus);
    if (wide) view.setBigUint64(at, BigInt(next)); else view.setUint32(at, next);
    fixed++;
  }
  return fixed;
}

/**
 * 1コマの長さがマイナス（iPhone の Safari は最後のコマを −6 と書く）になっている所を、ふつうの1コマの長さに直す
 * マイナスは符号なしで読むと約43億になり、動画の長さが約2千時間と出る（12-01 実際の動画で確認）
 * 直す値：直前のコマの長さ（無ければ tfhd の決まった長さ、それも無ければ 1）
 * @param {Uint8Array} bytes mp4（この中を直接書き直す）
 * @returns {number} 書き直したコマの数
 */
function fixSampleDurations(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let normal = 0;   // いま読んでいるトラックの決まった1コマの長さ（tfhd）
  let fixed = 0;
  walkBoxes(view, 0, bytes.byteLength, (type, start, header, end) => {
    const body = start + header;
    if (body + 8 > end) return;
    const flags = view.getUint32(body) & 0xFFFFFF;
    if (type === "tfhd") {
      let at = body + 8;                    // version・flags・トラック番号の後
      if (flags & 0x1) at += 8;             // base_data_offset
      if (flags & 0x2) at += 4;             // sample_description_index
      normal = (flags & 0x8) && at + 4 <= end ? view.getUint32(at) : 0;
    } else if (type === "trun" && (flags & 0x100)) { // 1コマごとに長さが書いてある trun だけ
      const count = view.getUint32(body + 4);
      let at = body + 8;
      if (flags & 0x1) at += 4;             // data_offset
      if (flags & 0x4) at += 4;             // first_sample_flags
      const step = 4 * [0x100, 0x200, 0x400, 0x800].filter((f) => flags & f).length;
      let last = normal;
      for (let k = 0; k < count && at + 4 <= end; k++, at += step) {
        const duration = view.getUint32(at);
        if (duration >= 0x80000000) { view.setUint32(at, last || normal || 1); fixed++; }
        else last = duration;
      }
    }
  });
  return fixed;
}

if (typeof module !== "undefined") module.exports = { fixMp4Duration, shiftToZero, fixSampleDurations, MP4_FIX };
