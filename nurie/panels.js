// 画面の切り替え：パネルの出し分け・向きのボタンの印・待ち時間のバー
// 主な関数：showPanel／markDirections／showWait
// app.js から使われる。各パネルの要素と pickedDirection・savedDirection は app.js のものを使う。向きの変換は direction.js、待ち時間の計算は wait_progress.js

/**
 * どのパネルを出すかを切り替える。再生中はボタンのパネルをすべて隠す。返すものなし
 * @param {string} name "choose"・"wait"・"done"・"error"・それ以外（すべて隠す）
 */
function showPanel(name) {
  choosePanel.hidden = name !== "choose";
  waitPanel.hidden = name !== "wait";
  donePanel.hidden = name !== "done";
  errorPanel.hidden = name !== "error";
}

/**
 * 向きのボタンの印（選ばれている向きに aria-pressed）と、「いまの動画」の表示を更新する。返すものなし
 * @param {boolean} canSave 保存できる動画があるか（false は録画に未対応の端末。そのときは「いま見た向き」と出し、保存の表示は隠す）
 */
function markDirections(canSave) {
  document.querySelectorAll("[data-pick]").forEach((button) => {
    const isChosen = directionFromButton(button.dataset.pick) === pickedDirection;
    button.setAttribute("aria-pressed", isChosen);
    button.querySelector("small").textContent = isChosen ? "✓ えらんでいます" : "";
  });
  document.querySelectorAll("[data-dir]").forEach((button) => {
    const isSaved = directionFromButton(button.dataset.dir) === savedDirection;
    button.setAttribute("aria-pressed", isSaved);
    button.querySelector("small").textContent = savedLabel(isSaved, canSave);
  });
  nowText.hidden = !canSave;
  nowText.textContent = `いまの動画：${directionName(savedDirection)}`;
}

/**
 * 向きのボタンの下に出す小さな文字を決める
 * @param {boolean} isSaved このボタンの向きが、保存できる（または最後に見た）向きか
 * @param {boolean} canSave 保存できる動画があるか
 * @returns {string} 選ばれていなければ空、保存できれば「いまの動画」、できない端末では「いま見た向き」
 */
function savedLabel(isSaved, canSave) {
  if (!isSaved) return "";
  if (canSave) return "いまの動画";
  return "いま見た向き";
}

/**
 * 待ち時間のバーと「あと◯秒」を更新する。返すものなし
 * @param {number} sec 再生が始まってからの秒数
 * @param {number} length 動画全体の秒数
 */
function showWait(sec, length) {
  const { percent, secondsLeft } = waitProgress(sec, length);
  document.getElementById("barfill").style.width = `${percent}%`;
  document.getElementById("left").textContent = `あと ${secondsLeft}秒`;
}
