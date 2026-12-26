// 印刷用のページの文字（日本語・英語の表）。画面なし
// 主な関数：printText（言語とキーから文字を返す）／paperDimensionsText（用紙の大きさの表示）
// print_view.js・print_app.js から使われる。英語の画面に日本語が残らないよう、キーは日英で同じものをそろえる（テストで確認）
// ブラウザでは globals、テストでは require で読み込む

const PRINT_WORDS = {
  ja: {
    home: "← ホームへ",
    title: "写真から、\n印刷できる塗り絵",
    lead: "うちの犬も、旅の写真も、塗り絵になる。",
    pick: "📷 写真をえらぶ",
    pickCaption: "10枚まで。1枚が1ページになります",
    promise: "登録なし・透かしなし（紙の下に小さくURLだけ）・写真は送りません（この端末の中だけで処理）",
    own: "自分で撮った写真を使ってね（他人の顔・キャラクターは使わないで）",
    tip: "明るい・ぼけていない・背景がすっきりした写真がきれいに出ます",
    making: "作っています…（線画）",
    saving: "PDFを作っています…",
    pageOf: (index, total) => `${index}/${total}ページ`,
    styleLabel: "塗り方", free: "自由に塗る", freeSub: "線だけ", number: "数字つき", numberSub: "番号の色で塗る",
    colorsLabel: "色の数", easy: "やさしい", medium: "ふつう", hard: "むずかしい", colors8: "8色", colors16: "16色", colors24: "24色",
    numberHint: "紙の下に「番号と色の見本表」が入ります",
    amountLabel: "線の量", few: "少なめ", normal: "ふつう", many: "多め",
    widthLabel: "線の太さ", thick: "太い", thickSub: "子ども向け", thin: "細い", thinSub: "大人向け",
    paperLabel: "用紙",
    sampleLabel: "カラー見本（紙の右下に元の色）", sampleOff: "入れない", sampleOn: "入れる",
    zoomNote: "番号は印刷すると読める大きさになります。タップで拡大",
    zoomClose: "✕ 閉じる",
    zoomLabel: "拡大表示",
    sampleNote: "元の写真も紙に入ります（人に渡すときは気をつけてね）",
    save: "⬇ PDFを保存", saveAgain: "⬇ もう一度保存",
    fileName: (name, pages) => `ファイル名：${name}（${pages}ページ）`,
    again: "別の写真にする",
    bookNote: "えらんだ順に1冊のPDFになります。設定は全ページ共通です",
    pageLabel: (index) => `${index}ページ目`, unreadable: "読めません",
    portrait: "縦", landscape: "横",
    paperInfo: (paperName, orientation, dimensions) => `${paperName}・${orientation}（${dimensions}）`,
    savedDone: "保存しました",
    printTip: "印刷するときは「実際のサイズ」か「100%」をえらんでね。「ページに合わせる」だと余白が変わります",
    errRead: "この写真は読めませんでした", errReadSub: "別の写真をえらんでください",
    errMany: "一度に選べるのは10枚までです", errManySub: "10枚以内で、もう一度えらんでください",
    errPartial: (index) => `${index}枚目の写真は読めませんでした`, errPartialSub: (rest) => `残りの${rest}枚で1冊にします`,
    errSave: "PDFを作れませんでした", errSaveSub: "枚数を減らすか、ほかのアプリを閉じて、もう一度ためしてください", retry: "もう一度ためす",
    toVideo: "ぬりえシアター（写真が塗り絵の動画になる）へ", toYu: "Yu-CEO のページへ",
    previewAlt: "印刷のプレビュー",
    languageGroup: "言語 / Language",
    pageTitle: "写真から、印刷できる塗り絵｜ぬりえシアター",
    metaDescription: "写真1枚から、家のプリンターで印刷して塗れる線画（PDF）を作ります。登録なし・透かしなし。写真は端末の外に送りません。",
  },
  en: {
    home: "← Home",
    title: "Your photo, as a printable coloring page",
    lead: "Your dog, your trip, your garden: all ready to color.",
    pick: "📷 Choose photos",
    pickCaption: "Up to 10. One photo = one page.",
    promise: "No sign-up. No watermark (just a small URL at the bottom). Your photos are never uploaded — everything stays on this device.",
    own: "Please use photos you took yourself (no other people’s faces or characters).",
    tip: "Bright, sharp photos with a simple background work best.",
    making: "Making your line art…",
    saving: "Making your PDF…",
    pageOf: (index, total) => `Page ${index} of ${total}`,
    styleLabel: "Coloring style", free: "Free", freeSub: "Lines only", number: "By number", numberSub: "Color by number",
    colorsLabel: "Number of colors", easy: "Easy", medium: "Medium", hard: "Hard", colors8: "8 colors", colors16: "16 colors", colors24: "24 colors",
    numberHint: "A number-to-color key is printed at the bottom.",
    amountLabel: "Amount of lines", few: "Fewer", normal: "Normal", many: "More",
    widthLabel: "Line width", thick: "Thick", thickSub: "for kids", thin: "Thin", thinSub: "for adults",
    paperLabel: "Paper size",
    sampleLabel: "Color reference (bottom right)", sampleOff: "Off", sampleOn: "On",
    zoomNote: "Numbers are readable when printed. Tap to zoom.",
    zoomClose: "✕ Close",
    zoomLabel: "Zoomed preview",
    sampleNote: "The original photo will also be printed on the page.",
    save: "⬇ Save PDF", saveAgain: "⬇ Save again",
    fileName: (name, pages) => `File: ${name} (${pages} ${pages > 1 ? "pages" : "page"})`,
    again: "Choose other photos",
    bookNote: "Pages follow the order you chose. Settings apply to all pages.",
    pageLabel: (index) => `Page ${index}`, unreadable: "Can’t read",
    portrait: "Portrait", landscape: "Landscape",
    paperInfo: (paperName, orientation, dimensions) => `${paperName} · ${orientation} (${dimensions})`,
    savedDone: "Saved",
    printTip: "When printing, choose “Actual size” or “100%”. “Fit to page” changes the margins.",
    errRead: "We couldn’t read this photo.", errReadSub: "Please choose another one.",
    errMany: "You can choose up to 10 photos at a time.", errManySub: "Please choose again (10 or fewer).",
    errPartial: (index) => `We couldn’t read photo ${index}.`, errPartialSub: (rest) => `Making the PDF with the other ${rest}.`,
    errSave: "We couldn’t make the PDF.", errSaveSub: "Try fewer photos, or close other apps and try again.", retry: "Try again",
    toVideo: "Coloring video maker (Japanese only)", toYu: "Yu-CEO’s page",
    previewAlt: "Print preview",
    languageGroup: "言語 / Language",
    pageTitle: "Your photo, as a printable coloring page | Nurie Theater",
    metaDescription: "Turn one photo into a printable coloring page (PDF) for your home printer. No sign-up, no watermark. Your photo never leaves this device.",
  },
};

/**
 * 画面の文字を返す
 * @param {string} language "ja" か "en"
 * @param {string} key 文字のキー（例："save"）。値が関数のものは、あとの引数を渡して呼ぶ
 * @param {...*} args 関数の文字に渡す値（例：pageOf なら 2, 5）
 * @returns {string} その言語の文字。キーが無いときはキー名（見つけやすくするため）
 */
function printText(language, key, ...args) {
  const table = PRINT_WORDS[language] || PRINT_WORDS.ja;
  const value = table[key];
  if (value === undefined) return key;
  return typeof value === "function" ? value(...args) : value;
}

/**
 * 用紙の大きさの表示（例：A4 の縦なら「210×297mm」）
 * @param {string} language "ja" か "en"
 * @param {string} paper "a4" か "letter"
 * @param {boolean} landscape 横向きなら true
 * @returns {string} 表示用の文字
 */
function paperDimensionsText(language, paper, landscape) {
  if (paper === "letter") {
    const inch = language === "ja" ? "インチ" : " in";
    return landscape ? `11×8.5${inch}` : `8.5×11${inch}`;
  }
  const unit = language === "ja" ? "mm" : " mm";
  return landscape ? `297×210${unit}` : `210×297${unit}`;
}

if (typeof module !== "undefined") {
  module.exports = { PRINT_WORDS, printText, paperDimensionsText };
}
