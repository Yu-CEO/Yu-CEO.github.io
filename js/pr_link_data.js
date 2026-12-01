/*
 * pr_link_data.js：日記の記事の下に出す「紹介枠（PR）」のデータ。日記の日付ごとに、紹介する物を1件まで書く
 * 紹介枠を出したい日記だけ、日付（日記のデータと同じ "YYYY-MM-DD"）をキーにして、次の項目を書いた { } を1つだけ入れた [ ] を書く。
 * 書いていない日・形が正しくない日・2件以上書いた日は、紹介枠を出さない（空のままなら今までどおり何も出ない）。
 *   linkName：数えるときの短い名前（英小文字・数字・ハイフン。40文字以内。例 "book-01"）。GoatCounter には「pr-」＋この名前だけが届く
 *   kind："used"＝「この記事で使っている物」／"book"＝「この記事で読んでいる本」
 *   name：物の名前（40文字以内）／note：Yuのひとこと（100文字以内。体験の言葉で。「おすすめ」などは使えない）
 *   asp：site_config.js の ASP_LIST の id（"a8" か "moshimo"）／destination：移動先の名前（20文字以内。例 "楽天市場"）
 *   tag：ASPの管理画面でコピーしたタグ（HTML）を、1文字も変えずに貼る。引用符（"）で囲み、中の " は \" と書く
 * 書き方の例（実際に使うときは、この例のコメントを外さずに、下の { } の中へ新しく書く）：
 *   "2026-12-02": [{ linkName: "book-01", kind: "book", name: "本の名前", note: "迷ったときに読み返しています。",
 *     asp: "moshimo", destination: "楽天ブックス", tag: "（ASP管理画面のタグをここに貼る）" }]
 * 検査は pr_link_validate.js。表示は pr_link_view.js。tests/pr_link_validate.test.js で、書いたデータが検査を通るかを確かめる。
 */

const PR_LINK_DATA = {
  // 本物のタグは、提携の承認後に貼る（今は空。空のあいだ、どの記事にも紹介枠は出ない）
};

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { PR_LINK_DATA };
}
