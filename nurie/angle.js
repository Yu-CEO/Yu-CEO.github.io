// 「視点が右（または左）へ回り込む」演出の計算と描画。仕上がりの絵（1枚）から、1コマずつ回り込んだ絵を作る
// 主な関数：cameraAt（時間→回り込み具合 0〜1）／groundDepth・rowOffset（奥行きと横ずれ）／renderAngleFrame（1コマを描く）
// 考え方：画面の下ほど手前。行ごとに横へずらし、右側が近づくようにかたむけ、少し寄って端を隠す
// 左は右の鏡写し（ずれ・かたむきの向きだけ反対。量と時間は同じ）。数値は試作（横896px）に合わせ、横幅に比率を合わせる
// app.js から使われる。ブラウザでは globals として、テストでは require で読み込む
const ANGLE = {
  SECONDS: 1.5,           // 演出全体の長さ（秒）。動画の最後にこの分だけ足す
  WAIT: 0.1,              // 正面のまま待つ秒数（動き出しまで）
  MOVE: 1.3,              // なめらかに回り込む秒数
  SHIFT_RATIO: 110 / 896, // 回り込みきったときの最大ずれ（横幅に対する割合。半分ほどにして、端の折り返しのすじを目立たなくする）
  PIVOT: 0.35,            // この奥行きを軸に回る（これより奥は右へ・手前は左へずれる）
  TILT: 0.10,             // 全体のかたむき（近づく側の端が反対の端よりこの割合だけ大きく見える）
  ZOOM: 1.12,             // 回り込みきったときの寄り（ずらした端を隠すため）
  PIXEL_CENTER: 0.5,      // 画素の左上ではなく中心の位置で計算するため（ずれを防ぐ）
  GROUND_TOP: 450 / 1200,     // 試作の縦1200pxの値。 奥行き0（いちばん奥）になる高さ（絵の高さに対する割合）
  GROUND_BOTTOM: 1100 / 1200, // 奥行き1（いちばん手前）になる高さ（同上）
  RIGHT: 1,               // 向き：右から回り込む（右側が近づく）
  LEFT: -1,               // 向き：左から回り込む（右の鏡写し）
  NONE: 0                 // 向き：回り込まない（塗り終わったら、回り込みの1.5秒を入れずに終わる）
};

/**
 * なめらかに0→1へ進む（始まりと終わりがゆっくり）
 * @param {number} t 0〜1（範囲外は端に丸める）
 * @returns {number} 0〜1
 */
function ease(t) {
  const clamped = Math.min(Math.max(t, 0), 1);
  return clamped * clamped * clamped * (clamped * (6 * clamped - 15) + 10);
}

/**
 * 演出が始まってからの秒数から、回り込み具合を返す
 * @param {number} sec 演出開始からの秒数
 * @returns {number} 0（正面）〜1（回り込みきった）。例：cameraAt(0.2)=0
 */
function cameraAt(sec) {
  return ease((sec - ANGLE.WAIT) / ANGLE.MOVE);
}

/**
 * 行の高さから奥行きを決める（下ほど手前）
 * @param {number} y 行の位置（px。小数可）
 * @param {number} height 絵の高さ（px）
 * @returns {number} 0（いちばん奥）〜1（いちばん手前）
 */
function groundDepth(y, height) {
  const top = ANGLE.GROUND_TOP * height;
  const bottom = ANGLE.GROUND_BOTTOM * height;
  return Math.min(Math.max((y - top) / (bottom - top), 0), 1);
}

/**
 * 奥行きdのものが、回り込み具合camのときに横へずれる量（右へ回ると奥は右、手前は左へ）
 * @param {number} depth 奥行き 0〜1
 * @param {number} cam 回り込み具合 0〜1
 * @param {number} width 絵の横幅（px）
 * @param {number} [direction] ANGLE.RIGHT（既定）か ANGLE.LEFT。左はずれの向きが反対
 * @returns {number} ずれ（px。プラスが右）
 */
function rowOffset(depth, cam, width, direction = ANGLE.RIGHT) {
  const shift = ANGLE.SHIFT_RATIO * width;
  return -direction * shift * cam * (depth - ANGLE.PIVOT) / (1 - ANGLE.PIVOT);
}

/**
 * かたむき・寄りの形を返す（出力の左右の端が、元の絵のどの高さの範囲を映すか）
 * @param {number} cam 回り込み具合 0〜1
 * @param {number} width 横幅（px）
 * @param {number} height 高さ（px）
 * @param {number} [direction] ANGLE.RIGHT（既定）か ANGLE.LEFT。近づく側（映す範囲が狭い側）が右か左か
 * @returns {{marginX:number, leftSpan:number, rightSpan:number}} 左右の余白と、左端・右端が映す縦の長さ
 */
function tiltShape(cam, width, height, direction = ANGLE.RIGHT) {
  const tilt = ANGLE.TILT * cam;
  const zoom = 1 + (ANGLE.ZOOM - 1) * cam;
  const farSpan = height / zoom * (1 + tilt / 2);  // 遠い側の端が映す縦の長さ
  const nearSpan = height / zoom * (1 - tilt / 2); // 近づく側の端が映す縦の長さ
  const nearIsRight = direction === ANGLE.RIGHT;
  return {
    marginX: width * (1 - 1 / zoom) / 2,
    leftSpan: nearIsRight ? farSpan : nearSpan,
    rightSpan: nearIsRight ? nearSpan : farSpan
  };
}

/**
 * 横位置が絵の外に出たとき、折り返して絵の中へ戻す（端に空白を出さないため）
 * @param {number} x 横位置（px）
 * @param {number} width 横幅（px）
 * @returns {number} 0〜width-1 の位置
 */
function foldX(x, width) {
  const last = width - 1;
  if (x < 0) return Math.min(-x, last);
  if (x > last) return Math.max(2 * last - x, 0);
  return x;
}

/**
 * 出力の1画素が、元の絵のどこを取るかを逆算する（行ずらし＋かたむき＋寄りをまとめて）
 * @param {number} outX 出力の横位置（画素の番号）
 * @param {number} outY 出力の縦位置
 * @param {number} width 横幅
 * @param {number} height 高さ
 * @param {{marginX:number, leftSpan:number, rightSpan:number}} shape tiltShape の結果（1コマにつき1回だけ作る）
 * @param {number} cam 回り込み具合 0〜1
 * @param {number} [direction] ANGLE.RIGHT（既定）か ANGLE.LEFT（shape も同じ向きで作ること）
 * @param {{x:number, y:number}} [target] 結果の書き込み先（毎画素で新しい物を作らず使い回すと速い）
 * @returns {{x:number, y:number}} 元の絵の位置（画素の番号の座標。小数）。cam=0 なら outX・outY と同じ
 */
function sourcePosition(outX, outY, width, height, shape, cam, direction = ANGLE.RIGHT, target = { x: 0, y: 0 }) {
  const center = ANGLE.PIXEL_CENTER;
  const ratioX = (outX + center) / width;
  const ratioY = (outY + center) / height;
  const tiltedX = shape.marginX + ratioX * (width - 2 * shape.marginX);
  const tiltedY = height / 2 + (ratioY - 0.5) * (shape.leftSpan * (1 - ratioX) + shape.rightSpan * ratioX);
  // かたむけた後の位置から、行ずらしを元に戻して取る場所を決める
  const depth = groundDepth(tiltedY, height);
  const shiftedX = tiltedX - rowOffset(depth, cam, width, direction);
  target.x = foldX(shiftedX - center, width);
  target.y = Math.min(Math.max(tiltedY - center, 0), height - 1);
  return target;
}

/**
 * 仕上がりの絵から、回り込みの1コマを作る（出力の画素ごとに1回のループで描く）
 * 速くするため、1行の中で変わらない値は行の先頭で計算している。計算の中身は sourcePosition と同じ（テストで一致を確認する）
 * 色は「双線形補間（となり合う4つの画素を、近さに応じた割合で混ぜて、なめらかにする方法）」で決める
 * @param {Uint8ClampedArray} source 仕上がりの絵（RGBA）
 * @param {Uint8ClampedArray} out 書き込み先（RGBA。sourceと同じ大きさ）
 * @param {number} width 横幅
 * @param {number} height 高さ
 * @param {number} cam 回り込み具合 0〜1
 * @param {number} [direction] ANGLE.RIGHT（既定）か ANGLE.LEFT。左は右の鏡写しになる
 */
function renderAngleFrame(source, out, width, height, cam, direction = ANGLE.RIGHT) {
  const center = ANGLE.PIXEL_CENTER;
  const shape = tiltShape(cam, width, height, direction);
  const lastX = width - 1;
  const lastY = height - 1;
  const spanSlope = (shape.rightSpan - shape.leftSpan) / width; // 横に1画素進むごとの、映す縦の長さの変化
  const tiltedXStep = (width - 2 * shape.marginX) / width;
  const shiftPerDepth = direction * ANGLE.SHIFT_RATIO * width * cam / (1 - ANGLE.PIVOT);
  const depthTop = ANGLE.GROUND_TOP * height;
  const depthScale = 1 / ((ANGLE.GROUND_BOTTOM - ANGLE.GROUND_TOP) * height);
  for (let outY = 0; outY < height; outY++) {
    const ratioY = (outY + center) / height - 0.5;
    let outIndex = outY * width * 4;
    for (let outX = 0; outX < width; outX++, outIndex += 4) {
      const span = shape.leftSpan + spanSlope * (outX + center);
      const tiltedY = height / 2 + ratioY * span;
      const depth = Math.min(Math.max((tiltedY - depthTop) * depthScale, 0), 1);
      let sourceX = shape.marginX + tiltedXStep * (outX + center) + shiftPerDepth * (depth - ANGLE.PIVOT) - center;
      if (sourceX < 0) sourceX = -sourceX; // はみ出しは折り返して埋める
      if (sourceX > lastX) sourceX = 2 * lastX - sourceX;
      sourceX = Math.min(Math.max(sourceX, 0), lastX);
      const sourceY = Math.min(Math.max(tiltedY - center, 0), lastY);
      const sourceLeft = Math.floor(sourceX);
      const sourceTop = Math.floor(sourceY);
      const fractionX = sourceX - sourceLeft;
      const fractionY = sourceY - sourceTop;
      const rightStep = sourceLeft < lastX ? 4 : 0; // 右端の列では右隣を見ない
      const downStep = sourceTop < lastY ? width * 4 : 0;
      const sourceIndex = (sourceTop * width + sourceLeft) * 4;
      const weightTopLeft = (1 - fractionX) * (1 - fractionY);
      const weightTopRight = fractionX * (1 - fractionY);
      const weightBottomLeft = (1 - fractionX) * fractionY;
      const weightBottomRight = fractionX * fractionY;
      for (let channel = 0; channel < 3; channel++) { // 赤・緑・青
        const base = sourceIndex + channel;
        let mixed = source[base] * weightTopLeft;
        mixed += source[base + rightStep] * weightTopRight;
        mixed += source[base + downStep] * weightBottomLeft;
        mixed += source[base + downStep + rightStep] * weightBottomRight;
        out[outIndex + channel] = mixed;
      }
      out[outIndex + 3] = 255;
    }
  }
}

if (typeof module !== "undefined") {
  module.exports = { ANGLE, ease, cameraAt, groundDepth, rowOffset, tiltShape, foldX, sourcePosition, renderAngleFrame };
}
