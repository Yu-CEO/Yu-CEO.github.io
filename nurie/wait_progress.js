// 待ち時間（バーの長さと「あと◯秒」）の計算。画面は触らない（テストできるようにするため）
// 主な関数：waitProgress
// panels.js の showWait から使われる。ブラウザでは globals として、テストでは require で読み込む

/**
 * 待ち時間のバーと「あと◯秒」に使う値を返す
 * @param {number} sec 再生が始まってからの秒数
 * @param {number} length 動画全体の秒数
 * @returns {{percent:number, secondsLeft:number}} percent は 0〜100、secondsLeft は切り上げた残り秒数（0以上）
 */
function waitProgress(sec, length) {
  const percent = Math.min(100, Math.max(0, (sec / length) * 100));
  const secondsLeft = Math.max(0, Math.ceil(length - sec));
  return { percent, secondsLeft };
}

if (typeof module !== "undefined") {
  module.exports = { waitProgress };
}
