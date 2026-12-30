/*
 * home_launch.js：ホームの最初の1画面の動き（日本語版・英語版で共通）
 * アイコンを押すと、大きい所がその道具の画面・名前・説明に入れ替わる。「ひらく」か大きい画像、または同じアイコンをもう一度押すと道具が開く。
 * 主な関数：showTool（大きい所を入れ替える）、startLaunch（ボタンに動きを付ける）
 * このファイルが動かないときは、アイコンがそのまま道具を開くリンクとして働く。
 */

/**
 * 大きい所を、選んだアイコンの道具に入れ替える。
 * @param {HTMLAnchorElement} icon 選んだアイコン（リンク）
 */
function showTool(icon) {
  const find = function (id) { return document.getElementById(id); };
  const image = find("lz-img");
  image.src = icon.dataset.img;
  image.style.backgroundColor = icon.dataset.bg;
  find("lz-stage").className = "lz-stage " + icon.className;
  find("lz-name").textContent = icon.querySelector("b").textContent;
  find("lz-note").textContent = icon.dataset.note;
  // 行き先も、アイコンのリンクと同じにする
  [find("lz-pic"), find("lz-open")].forEach(function (link) { link.href = icon.href; });
}

/** アイコンの1つずつに、押したときの動きを付ける。 */
function startLaunch() {
  const icons = Array.from(document.querySelectorAll(".lz-icons a"));
  if (!icons.length) return;
  icons.forEach(function (icon) {
    icon.addEventListener("click", function (event) {
      // もう選んでいるとき・新しいタブで開く操作のときは、ふつうのリンクとして開く
      if (icon.hasAttribute("aria-current") || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      icons.forEach(function (other) { other.removeAttribute("aria-current"); });
      icon.setAttribute("aria-current", "true");
      showTool(icon);
    });
  });
  showTool(icons[0]);
  // ほかの画像は、ページを読み終わってから先に取っておく（押したときにすぐ出すため）
  window.addEventListener("load", function () {
    icons.forEach(function (icon) { new Image().src = icon.dataset.img; });
  });
}

startLaunch();
