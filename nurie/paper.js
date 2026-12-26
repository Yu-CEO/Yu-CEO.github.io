// 用紙と配置の計算（画面なし・計算だけ）。A4／US Letter の大きさ、縦横の自動、余白、線画・番号表・カラー見本・URL の置き場所を決める
// 主な関数：isLandscape（縦横の判定）／pageSizeMm（用紙の大きさ）／layoutPage（1ページ分の配置）／mmToPt（mm→PDFの単位）
// print_page.js（ページを作る）・pdf_content.js（PDFの中身）・print_render.js（プレビュー）から使われる。ブラウザでは globals、テストでは require で読み込む
// ほかのファイルへは、定数を直接渡さず layoutPage の結果（pxPerMm・urlText）に入れて渡す（ブラウザでは const が全ファイル共通の名前になり、重なるとエラーになるため）
// 長さの単位はすべて mm（紙の左上が原点・下向きが +y）。PDFに書くときだけ pt に直す

const PAPER_SIZES = {
  a4: { name: "A4", widthMm: 210, heightMm: 297 },
  letter: { name: "US Letter", widthMm: 215.9, heightMm: 279.4 }, // 8.5×11インチ
};
const PAGE_MARGIN_MM = 10;     // 四辺の余白。多くのプリンターが印刷できない縁（約5mm）より内側に収めるため
const PX_PER_MM = 7;           // 線画を作る細かさ。7px/mm ≒ 178dpi で、印刷しても線がなめらか（用紙の長い辺で約2,000px）
const SAMPLE_LONG_MM = 40;     // カラー見本の長い辺
const BAND_GAP_MM = 4;         // 線画と、その下の番号表・カラー見本とのすき間
const SAMPLE_GAP_MM = 4;       // 番号表とカラー見本のすき間
const KEY_CELL_W_MM = 17;      // 番号表の1つ分の幅（色の四角5mm＋番号）
const KEY_CELL_H_MM = 7;       // 番号表の1つ分の高さ
const URL_FONT_MM = 2.6;       // 下の余白に入れる URL の文字の大きさ（約7pt）
const URL_FROM_BOTTOM_MM = 7;  // URL の文字の真ん中を、紙の下の端から何mmに置くか。多くのプリンターが印刷できない縁（約5mm）より内側で、線画の余白（10mm）より外。文字の高さ約2.6mmなので、下から約5.7〜8.3mmに収まり、切れない
const NUMBER_FONT_MM = 3.4;    // 番号の文字の大きさ（約9.6pt）。線画の中の番号と、番号表の番号で同じ。100%で印刷して読める大きさ
const KEY_SWATCH_MM = 5;       // 番号表の色の四角の大きさ
const KEY_SWATCH_TOP_MM = 1;   // 番号表の1つ分の上から、色の四角までのすき間（高さ7mmの中で、四角5mmを縦の真ん中にそろえるため）
const KEY_NUMBER_OFFSET_MM = 6.5; // 番号表で、番号の文字を四角の左端から何mm右に置くか（四角5mm＋すき間1.5mm）
const SWATCH_BORDER_MM = 0.25; // 色の四角の枠線の太さ
const SAMPLE_BORDER_MM = 0.2;  // カラー見本の枠線の太さ
const SAMPLE_BORDER_GRAY = 0.6; // カラー見本の枠線の濃さ（0＝黒・1＝白）
const URL_TEXT = "https://yu-ceo.github.io/nurie/";
const MAX_PHOTO_RATIO = 10;    // 写真の縦横の比の上限（長い辺÷短い辺）。これより細長いと、紙に収めた線画が数画素の幅になり、線画を作れないため
const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;        // PDF の長さの単位（pt）は 1インチ＝72

/**
 * 写真が横長かどうか。横長なら用紙も横向きにするため
 * @param {number} photoWidth 写真の幅（px）
 * @param {number} photoHeight 写真の高さ（px）
 * @returns {boolean} 横長なら true（正方形は縦向き）
 */
function isLandscape(photoWidth, photoHeight) {
  return photoWidth > photoHeight;
}

/**
 * 線画を作れる形の写真か。1×8000px のような極端に細長い写真は、紙に収めると幅が0画素になって作れない
 * @param {number} photoWidth 写真の幅（px）
 * @param {number} photoHeight 写真の高さ（px）
 * @returns {boolean} 作れるなら true。例：isPrintablePhotoSize(1, 8000) → false
 */
function isPrintablePhotoSize(photoWidth, photoHeight) {
  if (!(photoWidth > 0 && photoHeight > 0)) return false;
  const longer = Math.max(photoWidth, photoHeight);
  const shorter = Math.min(photoWidth, photoHeight);
  return longer / shorter <= MAX_PHOTO_RATIO;
}

/**
 * 用紙の大きさ（mm）を返す
 * @param {string} paper "a4" か "letter"
 * @param {boolean} landscape 横向きなら true
 * @returns {{width:number, height:number}} 例：pageSizeMm("a4", true) → { width: 297, height: 210 }
 */
function pageSizeMm(paper, landscape) {
  const size = PAPER_SIZES[paper] || PAPER_SIZES.a4;
  if (landscape) return { width: size.heightMm, height: size.widthMm };
  return { width: size.widthMm, height: size.heightMm };
}

/**
 * mm を PDF の単位（pt）に直す
 * @param {number} mm 長さ（mm）
 * @returns {number} 長さ（pt）。例：mmToPt(25.4) → 72
 */
function mmToPt(mm) {
  return (mm / MM_PER_INCH) * PT_PER_INCH;
}

/**
 * カラー見本の大きさ（長い辺が SAMPLE_LONG_MM。縦横比は写真と同じ）
 * @param {number} photoWidth 写真の幅（px）
 * @param {number} photoHeight 写真の高さ（px）
 * @returns {{width:number, height:number}} 見本の大きさ（mm）
 */
function sampleSizeMm(photoWidth, photoHeight) {
  const ratio = photoWidth / photoHeight;
  if (ratio >= 1) return { width: SAMPLE_LONG_MM, height: SAMPLE_LONG_MM / ratio };
  return { width: SAMPLE_LONG_MM * ratio, height: SAMPLE_LONG_MM };
}

/**
 * 番号表の並び（何列・何行）を決める。使う色の数の「最大」（8・16・24）で決めるので、写真が違っても配置が変わらない
 * @param {number} widthMm 番号表に使える幅（mm）
 * @param {number} colorCount 色の数（8・16・24）
 * @returns {{cols:number, rows:number, width:number, height:number}} 例：幅190mm・24色 → 11列×3行
 */
function keyGrid(widthMm, colorCount) {
  const cols = Math.max(1, Math.floor(widthMm / KEY_CELL_W_MM));
  const rows = Math.ceil(colorCount / cols);
  return { cols, rows, width: cols * KEY_CELL_W_MM, height: rows * KEY_CELL_H_MM };
}

/**
 * 1ページ分の配置を決める。線画は余白の内側に、縦横比を保って収める
 * @param {{paper:string, photoWidth:number, photoHeight:number, numbered:boolean, colorCount:number, sample:boolean}} options
 *   numbered＝数字つきか／colorCount＝数字つきの色の数／sample＝カラー見本を入れるか／pxPerMm＝線画の細かさ（省略すると PX_PER_MM。プレビューは粗くして速くするために小さい値を渡す）
 * @returns {object} page（用紙の大きさ）・inner（余白の内側）・art（線画の箱）・artPx（線画のpx数）・key（番号表）・sample（カラー見本）・url（URLの位置）
 */
function layoutPage(options) {
  const landscape = isLandscape(options.photoWidth, options.photoHeight);
  const page = pageSizeMm(options.paper, landscape);
  const inner = {
    x: PAGE_MARGIN_MM, y: PAGE_MARGIN_MM,
    width: page.width - PAGE_MARGIN_MM * 2, height: page.height - PAGE_MARGIN_MM * 2,
  };
  const sample = options.sample ? sampleSizeMm(options.photoWidth, options.photoHeight) : null;
  const keyWidth = inner.width - (sample ? sample.width + SAMPLE_GAP_MM : 0);
  const grid = options.numbered ? keyGrid(keyWidth, options.colorCount) : null;
  const bandHeight = Math.max(grid ? grid.height : 0, sample ? sample.height : 0);
  const gap = bandHeight > 0 ? BAND_GAP_MM : 0;
  const pxPerMm = options.pxPerMm || PX_PER_MM;
  const art = fitArt(inner, inner.height - bandHeight - gap, options.photoWidth / options.photoHeight);
  const bandTop = inner.y + inner.height - bandHeight;
  return {
    landscape, page, inner, art, pxPerMm, urlText: URL_TEXT, numberFontMm: NUMBER_FONT_MM,
    artPx: { width: Math.round(art.width * pxPerMm), height: Math.round(art.height * pxPerMm) },
    key: grid ? keyBox(inner.x, bandTop, grid) : null,
    sample: sample ? sampleBox(inner, sample) : null,
    url: { x: page.width / 2, y: page.height - URL_FROM_BOTTOM_MM, fontMm: URL_FONT_MM },
    strokes: { swatchBorderMm: SWATCH_BORDER_MM, sampleBorderMm: SAMPLE_BORDER_MM, sampleBorderGray: SAMPLE_BORDER_GRAY },
  };
}

/**
 * 番号表の置き場所と、1つ分の中の配置（プレビューと PDF が同じ値を使う）
 * @param {number} x 番号表の左端（mm）
 * @param {number} y 番号表の上端（mm）
 * @param {{cols:number, rows:number}} grid keyGrid の結果
 * @returns {object} 位置・列と行・1つ分の大きさ・色の四角の大きさと位置・番号の位置
 */
function keyBox(x, y, grid) {
  return {
    x, y, cols: grid.cols, rows: grid.rows,
    cellWidth: KEY_CELL_W_MM, cellHeight: KEY_CELL_H_MM,
    swatchMm: KEY_SWATCH_MM, swatchTopMm: KEY_SWATCH_TOP_MM, numberOffsetMm: KEY_NUMBER_OFFSET_MM,
  };
}

/**
 * カラー見本の置き場所（余白の内側の右下）
 * @param {{x:number,y:number,width:number,height:number}} inner 余白の内側
 * @param {{width:number, height:number}} size 見本の大きさ（mm）
 * @returns {{x:number,y:number,width:number,height:number}} 見本の箱（mm）
 */
function sampleBox(inner, size) {
  return {
    x: inner.x + inner.width - size.width,
    y: inner.y + inner.height - size.height,
    width: size.width, height: size.height,
  };
}

/**
 * 使える範囲に、縦横比を保ったまま一番大きく収め、真ん中に置く
 * @param {{x:number,y:number,width:number}} inner 余白の内側
 * @param {number} availableHeight 線画に使える高さ（mm）
 * @param {number} ratio 写真の 幅÷高さ
 * @returns {{x:number,y:number,width:number,height:number}} 線画の箱（mm）
 */
function fitArt(inner, availableHeight, ratio) {
  let width = inner.width;
  let height = width / ratio;
  if (height > availableHeight) {
    height = availableHeight;
    width = height * ratio;
  }
  return {
    x: inner.x + (inner.width - width) / 2,
    y: inner.y + (availableHeight - height) / 2,
    width, height,
  };
}

if (typeof module !== "undefined") {
  module.exports = {
    PAPER_SIZES, PAGE_MARGIN_MM, PX_PER_MM, SAMPLE_LONG_MM, URL_TEXT, KEY_CELL_W_MM, KEY_CELL_H_MM,
    isLandscape, isPrintablePhotoSize, pageSizeMm, mmToPt, sampleSizeMm, keyGrid, layoutPage,
  };
}
