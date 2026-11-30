// 回り込みの向き（右・左）の名前と変換。画面は触らない（テストできるようにするため）
// 主な関数：normalizeDirection（向きの正規化）／directionName（表示名）／directionFromButton（ボタンの名前→向き）
// angle.js の ANGLE.RIGHT・ANGLE.LEFT を使う（index.html で angle.js を先に読み込むこと）
// app.js から使われる。ブラウザでは globals として、テストでは require で読み込む
// ブラウザでは angle.js の const ANGLE と同じ名前を2回宣言するとエラーになるため、別名 DIRECTION_ANGLE にしている
const DIRECTION_ANGLE = (typeof ANGLE !== "undefined") ? ANGLE : require("./angle.js").ANGLE;

/**
 * 向きの値を、右（既定）か左のどちらかに直す。選ばれていない・おかしな値のときは右にするため
 * @param {*} value ANGLE.LEFT なら左。それ以外はすべて右
 * @returns {number} ANGLE.RIGHT か ANGLE.LEFT
 */
function normalizeDirection(value) {
  return value === DIRECTION_ANGLE.LEFT ? DIRECTION_ANGLE.LEFT : DIRECTION_ANGLE.RIGHT;
}

/**
 * 画面に出す向きの名前を返す
 * @param {number} direction ANGLE.RIGHT か ANGLE.LEFT
 * @returns {string} 例：directionName(ANGLE.LEFT) → "左から回り込む"
 */
function directionName(direction) {
  return normalizeDirection(direction) === DIRECTION_ANGLE.LEFT ? "左から回り込む" : "右から回り込む";
}

/**
 * ボタンに書いた名前（data-pick・data-dir の値）を向きに直す
 * @param {string} name "left" なら左。それ以外は右
 * @returns {number} ANGLE.LEFT か ANGLE.RIGHT
 */
function directionFromButton(name) {
  return name === "left" ? DIRECTION_ANGLE.LEFT : DIRECTION_ANGLE.RIGHT;
}

if (typeof module !== "undefined") {
  module.exports = { normalizeDirection, directionName, directionFromButton };
}
