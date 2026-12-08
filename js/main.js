/*
 * main.js：入口。ページを開いたときの流れだけを書く
 * 1. 日本時間の日付で「今日の1枚」の色・絵・ひとことを決め（daily_today.js）、塗れる絵（paint_view.js）とカードの文字（today_card_view.js）を出す。
 *    大ボタンで今日の1枚へ移る（today_jump.js）。会社づくりの日数を出す（company_days.js）
 * 2. AI役員の顔と発言を出す（officer_view.js）
 * 3. 無料の道具の一覧（tools_view.js）、設定のURLで TikTok・Zenn・LINE の出し分け（link_button.js）、道具箱（toolbox_view.js）
 * 4. URLの # の場所への移動（hash_jump.js）。開いたときの紙ふぶきは出さない（紙ふぶきは塗り終えたときだけ）
 * 5. 最新の日記と前の3件を読み込み、「最終更新」も出す（diary_latest_panel.js・last_updated_view.js）。失敗したら「もう一度読み込む」でやり直せる
 * index.html の最後に読み込まれる。
 */

// AI役員の区画で最初に出す発言の番号を、前回と違うものにして返す（保存場所は端末の中だけ）
function pickForThisVisit(key, count) {
  return pickNewIndex(key, count, Math.random, function () {
    return window.localStorage;
  });
}

// 日記の区画を読み込む（読み直しにも使う）
function loadHomeDiary() {
  const paths = { entryPage: "diary/entry.html", heroFolder: "diary/heroes/" };
  showLatestDiary("diary/entries/", paths, function (latestDate) {
    showLastUpdated(latestDate, PAINT_TEXT_JA);
  }).then(function (shown) {
    // 日記が出ると下の区画の位置がずれるので、URLの # の場所へ移動し直す
    if (shown) {
      jumpToHashTarget();
    }
  });
}

// 今日の1枚：日本時間の日付で、絵・色・ひとことが決まる（全員が同じ。端末には何も保存しない）
const todayPick = pickDailyToday(Date.now(), PAINT_SCENES.length, PAINT_PALETTES.length, OFFICER_QUOTES);
// 今日の色は「今日の1枚」のカードの中だけに効かせる（サイト全体の差し色は夕焼けに固定。css/home_today.css）
document.getElementById("today").classList.add("theme-" + todayPick.paletteIndex);
startPaintCanvas(PAINT_SCENES[todayPick.sceneIndex], PAINT_PALETTES[todayPick.paletteIndex], PAINT_TEXT_JA);
showTodayCard({
  text: PAINT_TEXT_JA,
  date: todayPick.date,
  paletteName: PAINT_PALETTES[todayPick.paletteIndex].name,
  quote: todayPick.quoteIndex === null ? null : OFFICER_QUOTES[todayPick.quoteIndex],
  paths: { facePath: "assets/faces/", entryPage: "diary/entry.html" },
  linkLanguage: ""
});
bindTodayJump("go-today", "today");
showCompanyDays(new Date());
showOfficers(OFFICER_QUOTES, pickForThisVisit("home-officer", OFFICER_QUOTES.length));

showToolList("tool-list", TOOLS_DATA);
applyLinkButton("bar-tiktok", SITE_CONFIG.TIKTOK_URL);
applyLinkButton("diary-zenn", SITE_CONFIG.ZENN_URL);
applyLinkButton("line-openchat", SITE_CONFIG.LINE_OPENCHAT_URL);
applyLinkButton("line-official", SITE_CONFIG.LINE_OFFICIAL_URL);
setPanelVisible("line-panel", decideLineButtons(SITE_CONFIG.LINE_OPENCHAT_URL, SITE_CONFIG.LINE_OFFICIAL_URL).showPanel);
showToolbox(TOOLBOX_DATA, ASP_LIST);

jumpToHashTarget();
document.getElementById("diary-retry").addEventListener("click", loadHomeDiary);
loadHomeDiary();
