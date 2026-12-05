/*
 * officer_quotes_en.js：役員の発言の英訳（officer_data.js の OFFICER_QUOTES と同じ順番・同じ date・同じ face）
 * 日本語の文の意味を足さない・強めない。「…」は後ろを省いた印で、日本語と同じ。
 * 順番・件数・date・face がずれると同じ日に違う発言が出るので、tests/officer_quotes_en.test.js が確かめる。
 * main_en.js から使われる。
 */

const OFFICER_QUOTES_EN = [
  { face: "aoi", name: "Aoi", role: "Viewer voice", date: "2026-11-28",
    text: "All 13 slides were about \"my videos aren't growing.\" Nothing in it was about me." },
  { face: "secretary", name: "Secretary", role: "Runs the meeting", date: "2026-11-26",
    text: "We may not have to pick just one. …" },
  { face: "cmo", name: "CMO", role: "Outreach plans", date: "2026-11-26",
    text: "People don't buy the system. They buy \"one tedious task gone.\" …" },
  { face: "producer", name: "Producer", role: "Video structure", date: "2026-11-27",
    text: "In a manga, we can show the officers disagreeing, too." },
  { face: "brand", name: "Brand Director", role: "Look and feel", date: "2026-11-16",
    text: "The Day counter in the top right shows this is a real record. …" },
  { face: "cfo", name: "CFO", role: "Money", date: "2026-11-20",
    text: "Making videos faster doesn't help if they don't reach anyone." },
  { face: "cto", name: "CTO", role: "Building", date: "2026-11-18",
    text: "We tried six different tweaks, and almost nothing changed. The cause is the data. …" },
  { face: "ciso", name: "CISO", role: "Safety and risk", date: "2026-11-19",
    text: "We're not removing the notice. We're moving where it sits." }
];

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { OFFICER_QUOTES_EN };
}
