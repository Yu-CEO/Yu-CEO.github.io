/*
 * external_mark.js：新しいタブで開くリンクの最後に、「↗」（外へ出る印）と、読み上げ用の「（新しいタブで開きます）」を足す
 * 主な関数：appendExternalMark。リンクの文字そのものは変えず、後ろに2つの小さな部品（span）を足すだけ。
 * 「↗」は見た目だけ（読み上げない）。読み上げ用の文は画面には出さない（css/buttons.css の .ext・.screen-reader-only）。
 * diary_exit_view.js（日記の出口）・tools_view.js・toolbox_view.js から使われる。tests/hig_external_mark.test.js でテストする。
 * HTML に最初から書くリンクは、同じ形（<span class="ext">…</span><span class="screen-reader-only">…</span>）を直接書いている。
 */

// 外へ出る印（見た目だけ）。前に半角の空白を入れて、文字とくっつかないようにする
const EXTERNAL_MARK_TEXT = " ↗";
// 読み上げ用の文（日本語のページ用）。英語のページは「opens in a new tab」を渡す
const EXTERNAL_HINT_JA = "（新しいタブで開きます）";

/**
 * リンク（など）の最後に、「↗」と読み上げ用の文を足す。
 * @param {HTMLElement} link 足す先のリンク
 * @param {string} hintText 読み上げ用の文（空の文字なら、読み上げ用は足さない。すでに aria-label で伝えているリンク用）
 * @returns {void}
 * @example appendExternalMark(link, EXTERNAL_HINT_JA)
 */
function appendExternalMark(link, hintText) {
  const mark = document.createElement("span");
  mark.className = "ext";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = EXTERNAL_MARK_TEXT;
  link.appendChild(mark);
  if (hintText === "") {
    return;
  }
  const hint = document.createElement("span");
  hint.className = "screen-reader-only";
  hint.textContent = hintText;
  link.appendChild(hint);
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { appendExternalMark, EXTERNAL_MARK_TEXT, EXTERNAL_HINT_JA };
}
