// 言語（日本語・英語）の決め方。画面なし・計算だけ
// 主な関数：pickLanguage（URL→ブラウザの言語の順で決める）／defaultPaperFor（言語に合う初期の用紙）
// print_app.js から使われる。文字そのものの表は print_words.js。ブラウザでは globals、テストでは require で読み込む

/**
 * 最初に使う言語を決める。URL の ?lang=ja / ?lang=en があればそれを優先し、なければブラウザの言語（日本語なら日本語、それ以外は英語）
 * @param {string} search URL の「?」以降（例："?lang=en"）
 * @param {string} browserLanguage ブラウザの言語（例："ja-JP"）
 * @returns {string} "ja" か "en"
 */
function pickLanguage(search, browserLanguage) {
  const fromUrl = new URLSearchParams(search || "").get("lang");
  if (fromUrl === "ja" || fromUrl === "en") return fromUrl;
  return String(browserLanguage || "").toLowerCase().startsWith("ja") ? "ja" : "en";
}

/**
 * 言語に合う初期の用紙。日本は A4、英語圏は US Letter が一般的なため
 * @param {string} language "ja" か "en"
 * @returns {string} "a4" か "letter"
 */
function defaultPaperFor(language) {
  return language === "ja" ? "a4" : "letter";
}

if (typeof module !== "undefined") {
  module.exports = { pickLanguage, defaultPaperFor };
}
