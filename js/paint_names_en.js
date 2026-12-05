/*
 * paint_names_en.js：絵と色の英語の名前（paint_data.js の PAINT_SCENES・PAINT_PALETTES と同じ順番・同じ件数）
 * 順番がずれると、日本語版と英語版で同じ日に違う名前が出るので、tests/officer_quotes_en.test.js が件数を確かめる。
 * main_en.js から使われる。
 */

// 絵の名前（朝の島・机から打ち上げ・気球の旅の順）
const PAINT_SCENE_NAMES_EN = ["Morning Island", "Liftoff from the Desk", "Balloon Trip"];

// 色の名前（いちごソーダ・ラムネ・夕やけ・ゆめ空・若葉の順）
const PAINT_PALETTE_NAMES_EN = ["Strawberry Soda", "Ramune Soda", "Sunset", "Dream Sky", "Fresh Leaves"];

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { PAINT_SCENE_NAMES_EN, PAINT_PALETTE_NAMES_EN };
}
