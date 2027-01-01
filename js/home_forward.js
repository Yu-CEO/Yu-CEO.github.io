/*
 * home_forward.js：前のホームの場所（#today・#tools など）へのリンクを、移した先の dougu.html へ送る（2027-01-01 にホームを作り直したため）
 * index.html だけで読み込む。
 */
const MOVED_HOME_PLACES = ["launch", "top", "today", "today-scene", "nurie", "officers", "diary-latest", "line-panel", "toolbox"];
if (MOVED_HOME_PLACES.includes(location.hash.slice(1))) {
  location.replace("dougu.html" + location.hash);
}
