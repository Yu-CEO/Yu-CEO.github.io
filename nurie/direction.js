// 回り込みの向き（右・左・回り込まない）の名前と変換。画面は触らない（テストできるようにするため）
// 向きは右（ANGLE.RIGHT）・左（ANGLE.LEFT）・回り込まない（ANGLE.NONE）の3つ
// 主な関数：normalizeDirection（向きの正規化）／directionName（表示名）／directionFromButton（ボタンの名前→向き）／angleSecondsFor（回り込みの秒数）
// angle.js の ANGLE.RIGHT・ANGLE.LEFT・ANGLE.NONE と、回り込みの秒数（ANGLE.SECONDS）を使う（index.html で angle.js を先に読み込むこと）
// app.js から使われる。ブラウザでは globals として、テストでは require で読み込む
// ブラウザでは angle.js の const ANGLE と同じ名前を2回宣言するとエラーになるため、別名 DIRECTION_ANGLE にしている
const DIRECTION_ANGLE = (typeof ANGLE !== "undefined") ? ANGLE : require("./angle.js").ANGLE;

/**
 * 向きの値を、右（既定）・左・回り込まないのどれかに直す。選ばれていない・おかしな値のときは右にするため
 * @param {*} value ANGLE.LEFT なら左、ANGLE.NONE なら回り込まない。それ以外はすべて右
 * @returns {number} ANGLE.RIGHT・ANGLE.LEFT・ANGLE.NONE のどれか
 */
function normalizeDirection(value) {
  if (value === DIRECTION_ANGLE.LEFT) return DIRECTION_ANGLE.LEFT;
  if (value === DIRECTION_ANGLE.NONE) return DIRECTION_ANGLE.NONE;
  return DIRECTION_ANGLE.RIGHT;
}

/**
 * 画面に出す向きの名前を返す
 * @param {number} direction ANGLE.RIGHT・ANGLE.LEFT・ANGLE.NONE
 * @returns {string} 例：directionName(ANGLE.LEFT) → "左から回り込む"
 */
function directionName(direction) {
  const normalized = normalizeDirection(direction);
  if (normalized === DIRECTION_ANGLE.LEFT) return "左から回り込む";
  if (normalized === DIRECTION_ANGLE.NONE) return "回り込みなし";
  return "右から回り込む";
}

/**
 * ボタンに書いた名前（data-pick・data-dir の値）を向きに直す
 * @param {string} name "left" なら左、"none" なら回り込まない。それ以外は右
 * @returns {number} ANGLE.LEFT・ANGLE.NONE・ANGLE.RIGHT のどれか
 */
function directionFromButton(name) {
  if (name === "left") return DIRECTION_ANGLE.LEFT;
  if (name === "none") return DIRECTION_ANGLE.NONE;
  return DIRECTION_ANGLE.RIGHT;
}

/**
 * 動画の最後に足す、回り込みの秒数を返す（回り込まないときは足さない）
 * @param {number} direction ANGLE.RIGHT・ANGLE.LEFT・ANGLE.NONE
 * @returns {number} 回り込まないなら 0、それ以外は ANGLE.SECONDS（1.5秒）
 */
function angleSecondsFor(direction) {
  return normalizeDirection(direction) === DIRECTION_ANGLE.NONE ? 0 : DIRECTION_ANGLE.SECONDS;
}

if (typeof module !== "undefined") {
  module.exports = { normalizeDirection, directionName, directionFromButton, angleSecondsFor };
}
