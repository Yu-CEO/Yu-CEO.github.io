/*
 * main_en.js：英語版の入口（en/index.html）を開いたときの流れだけを書く
 * 1. 日本語版と同じ関数（daily_today.js）で、同じ日は同じ絵・同じ色を決め、英語の表で出す
 * 2. 最新の日記の日付を読み込み、「Last updated: …」を出す（読めない・0件のときは行ごと隠す）
 * 3. 場面の動き（ふわっと出る・アバターの拡大・メニューの印）を始める（scroll_reveal.js・showcase_zoom.js・bar_current.js）
 * 英語版には、役員の区画・道具箱（PR）・広告は置かない。無料の道具の一覧は en/index.html に直接書いてある（2026-12-26 追加・JS なし）。ブラウザの言語で別のページへ移さない。
 * en/index.html の最後に読み込まれる。tests/en_page.test.js でテストする。
 */

/**
 * 絵の番号を受け取り、英語の名前をつけた絵の写しを返す。元のデータ（PAINT_SCENES）は変えない。
 * @param {number} sceneIndex 絵の番号
 * @returns {object} 名前が英語になった絵
 */
function buildEnglishScene(sceneIndex) {
  return Object.assign({}, PAINT_SCENES[sceneIndex], { name: PAINT_SCENE_NAMES_EN[sceneIndex] });
}

/**
 * 色の番号を受け取り、英語の名前をつけた色の組の写しを返す。元のデータ（PAINT_PALETTES）は変えない。
 * @param {number} paletteIndex 色の番号
 * @returns {object} 名前が英語になった色の組
 */
function buildEnglishPalette(paletteIndex) {
  return Object.assign({}, PAINT_PALETTES[paletteIndex], { name: PAINT_PALETTE_NAMES_EN[paletteIndex] });
}

// 英語版の入口の流れ。日本語版と同じ日の番号を使い、英語のデータは日本語と同じ番号で取り出す
function startEnglishHome() {
  const todayPick = pickDailyToday(Date.now(), PAINT_SCENES.length, PAINT_PALETTES.length, OFFICER_QUOTES);
  const palette = buildEnglishPalette(todayPick.paletteIndex);
  // 今日の色は「今日の1枚」のカードの中だけに効かせる（css/home_today.css）
  document.getElementById("today").classList.add("theme-" + todayPick.paletteIndex);
  startPaintCanvas(buildEnglishScene(todayPick.sceneIndex), palette, PAINT_TEXT_EN);
  showTodayCard({
    text: PAINT_TEXT_EN,
    date: todayPick.date,
    paletteName: palette.name,
    quote: null, // 今日の1枚に「役員のひとこと」は出さない（日本語版と同じ。12-08 決定）
    paths: { facePath: "../assets/faces/", entryPage: "../diary/entry.html" },
    linkLanguage: "ja"
  });
  // 場面の動き（ふわっと出る・アバターの拡大・メニューの印）。動きを減らす設定・JS が使えない環境では何もしない
  startScrollReveal();
  startShowcaseZoom("showcase");
  startBarCurrent(["today-scene"]);
  loadDiaryIndex("../diary/entries/").then(function (dates) {
    let latestDate = null;
    if (dates !== null && dates.length > 0) {
      latestDate = dates[0];
    }
    showLastUpdated(latestDate, PAINT_TEXT_EN);
  });
}

startEnglishHome();
