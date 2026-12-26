// PDF のファイル名と、端末への保存（ダウンロード）。通信はしない
// 主な関数：pdfFileName（ファイル名）／downloadBlob（保存リンクを作って押す）
// print_app.js から使われる。ブラウザでは globals、テストでは require で読み込む

/**
 * 用紙が分かるファイル名を返す。1枚なら nurie-a4.pdf、複数なら nurie-a4-5pages.pdf
 * @param {string} paper "a4" か "letter"
 * @param {number} pageCount ページ数
 * @returns {string} ファイル名
 */
function pdfFileName(paper, pageCount) {
  const paperPart = paper === "letter" ? "letter" : "a4";
  const pagesPart = pageCount > 1 ? `-${pageCount}pages` : "";
  return `nurie-${paperPart}${pagesPart}.pdf`;
}

/**
 * 作ったファイルを端末に保存する（画面の外に置いたリンクを押す。ブラウザの外には送らない）。返すものなし
 * @param {Blob} blob 保存するデータ
 * @param {string} fileName 保存するときの名前
 */
function downloadBlob(blob, fileName) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // すぐ消すと保存が間に合わない端末があるため、1分あとに片づける
}

if (typeof module !== "undefined") {
  module.exports = { pdfFileName };
}
