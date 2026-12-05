/*
 * today_jump.js：一番大きいボタン「今日の1枚を塗る（写真なし）」を押したとき、同じページの「今日の1枚」へ移る
 * 移ったあと、カードに枠を1.5秒だけ出して、カードにフォーカスを渡す（どこに来たか分かるように）。写真も通信も使わない。
 * 主な関数：bindTodayJump。main.js から使われる。tests/today_card_view.test.js でテストする。
 */

const TODAY_FLASH_CLASS = "flash"; // 枠を出すための class（css/home_today.css）
const TODAY_FLASH_MS = 1500;       // 枠を出しておく時間（1.5秒。長いと「動き続けている」ように見えるため）

/**
 * ボタンを押したら、カードへ移る動きをつける。部品がなければ何もしない。
 * @param {string} buttonId ボタン（<a href="#today">）の id
 * @param {string} cardId 「今日の1枚」のカードの id
 * @returns {boolean} 動きをつけられたら true
 * @example bindTodayJump("go-today", "today")
 */
function bindTodayJump(buttonId, cardId) {
  const button = document.getElementById(buttonId);
  const card = document.getElementById(cardId);
  if (button === null || card === null) {
    return false;
  }
  button.addEventListener("click", function (event) {
    event.preventDefault();
    card.scrollIntoView({ block: "start" });
    card.focus({ preventScroll: true });
    card.classList.add(TODAY_FLASH_CLASS);
    setTimeout(function () {
      card.classList.remove(TODAY_FLASH_CLASS);
    }, TODAY_FLASH_MS);
  });
  return true;
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { bindTodayJump };
}
