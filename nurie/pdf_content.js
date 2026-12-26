// PDF の1ページ分の「描き方の命令」（コンテンツストリーム）を作る。画面なし・文字列を作るだけ
// 主な関数：buildPageContent（命令の文字列）／textWidthMm（文字列の幅）／formatNumber
// 線画・カラー見本は画像（pdf_writer.js が入れる）を置き、番号・見本表・URL は文字と四角で描く（文字は PDF の標準フォント Helvetica なので埋め込み不要）
// pdf_writer.js から使われる。長さは paper.js の mmToPt で pt に直す。ブラウザでは globals、テストでは require で読み込む
if (typeof require !== "undefined") {
  var { mmToPt } = require("./paper.js");
}

// Helvetica の文字幅（文字コード 32〜126。1文字＝1000のうち何か）。URL を真ん中に置くために使う
const PDF_HELVETICA_WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const PDF_UNKNOWN_CHAR_WIDTH = 556; // 表に無い文字の幅（数字と同じ幅。今は ASCII の文字しか使わないので予備）
const PDF_URL_GRAY = 0.1;          // URL の文字の濃さ（0＝黒・1＝白）。小さな文字でも印刷でかすれないよう、黒に近くする
const PDF_DIGIT_HEIGHT = 0.72;     // Helvetica の数字の高さ（文字の大きさに対する割合）

/**
 * PDF に書く数を文字にする（小数点以下3けた）
 * @param {number} value 数
 * @returns {string} 例：formatNumber(1.23456) → "1.235"
 */
function formatNumber(value) {
  return String(Math.round(value * 1000) / 1000);
}

/**
 * 文字列の幅（mm）。URL を真ん中に置くために使う
 * @param {string} text ASCII の文字列
 * @param {number} fontMm 文字の大きさ（mm）
 * @returns {number} 幅（mm）
 */
function textWidthMm(text, fontMm) {
  let total = 0;
  for (const character of text) {
    const code = character.charCodeAt(0);
    total += code >= 32 && code <= 126 ? PDF_HELVETICA_WIDTHS[code - 32] : PDF_UNKNOWN_CHAR_WIDTH;
  }
  return (total / 1000) * fontMm;
}

// PDF の文字列の中で特別な意味をもつ記号（\ ( )）の前に \ をつける
function escapePdfText(text) {
  return text.replace(/[\\()]/g, (character) => "\\" + character);
}

// 1つの文字列を、左端 leftMm・ベースライン baselineMm（どちらも紙の左上が原点・mm）に描く命令
function drawText(text, leftMm, baselineMm, fontName, fontMm, pageHeightMm) {
  const x = formatNumber(mmToPt(leftMm));
  const y = formatNumber(mmToPt(pageHeightMm - baselineMm));
  return `BT /${fontName} ${formatNumber(mmToPt(fontMm))} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`;
}

// 画像を置く命令（画像は「1×1の正方形」に描かれるので、cm で大きさと位置を決める）
function placeImage(name, box, pageHeightMm) {
  const w = formatNumber(mmToPt(box.width));
  const h = formatNumber(mmToPt(box.height));
  const x = formatNumber(mmToPt(box.x));
  const y = formatNumber(mmToPt(pageHeightMm - box.y - box.height));
  return `q ${w} 0 0 ${h} ${x} ${y} cm /${name} Do Q`;
}

// 四角を描く命令（mode＝"f" 塗る／"S" 枠線）。box は紙の左上が原点・mm
function rectangle(box, mode, pageHeightMm) {
  const x = formatNumber(mmToPt(box.x));
  const y = formatNumber(mmToPt(pageHeightMm - box.y - box.height));
  return `${x} ${y} ${formatNumber(mmToPt(box.width))} ${formatNumber(mmToPt(box.height))} re ${mode}`;
}

/**
 * 番号と色の見本表を描く命令の並び（置き場所・大きさは layout.key の値。プレビューと同じ値を使う）
 * @param {object} model ページモデル
 * @param {number} pageHeightMm 用紙の高さ（mm）
 * @returns {string[]} 命令の並び
 */
function drawKey(model, pageHeightMm) {
  const commands = [];
  const key = model.layout.key;
  const borderPt = formatNumber(mmToPt(model.layout.strokes.swatchBorderMm));
  model.key.forEach((entry, index) => {
    const cellX = key.x + (index % key.cols) * key.cellWidth;
    const cellY = key.y + Math.floor(index / key.cols) * key.cellHeight;
    const square = { x: cellX, y: cellY + key.swatchTopMm, width: key.swatchMm, height: key.swatchMm };
    const [r, g, b] = entry.rgb.map((value) => formatNumber(value / 255));
    commands.push(`q ${r} ${g} ${b} rg ${rectangle(square, "f", pageHeightMm)} Q`);
    commands.push(`q 0 G ${borderPt} w ${rectangle(square, "S", pageHeightMm)} Q`);
    const baseline = square.y + key.swatchMm / 2 + model.numberFontMm * PDF_DIGIT_HEIGHT / 2;
    commands.push(drawText(String(entry.number), cellX + key.numberOffsetMm, baseline, "F2", model.numberFontMm, pageHeightMm));
  });
  return commands;
}

/**
 * ページの命令（コンテンツストリーム）を作る。順番：線画→番号→見本表→カラー見本→URL
 * @param {object} model print_page.js のページモデル
 * @returns {string} PDF のコンテンツストリームの中身。画像の名前は ImArt（線画）・ImSample（カラー見本）
 */
function buildPageContent(model) {
  const layout = model.layout;
  const pageHeight = layout.page.height;
  const commands = ["0 g", placeImage("ImArt", layout.art, pageHeight)];
  for (const label of model.labels) {
    const widthMm = textWidthMm(label.text, model.numberFontMm);
    const baseline = label.yMm + model.numberFontMm * PDF_DIGIT_HEIGHT / 2;
    commands.push(drawText(label.text, label.xMm - widthMm / 2, baseline, "F2", model.numberFontMm, pageHeight));
  }
  if (layout.key) commands.push(...drawKey(model, pageHeight));
  if (model.sample && layout.sample) {
    commands.push(placeImage("ImSample", layout.sample, pageHeight));
    const strokes = layout.strokes;
    const borderPt = formatNumber(mmToPt(strokes.sampleBorderMm));
    commands.push(`q ${strokes.sampleBorderGray} G ${borderPt} w ${rectangle(layout.sample, "S", pageHeight)} Q`);
  }
  const url = layout.url;
  const urlLeft = url.x - textWidthMm(layout.urlText, url.fontMm) / 2;
  commands.push(`${PDF_URL_GRAY} g`);
  commands.push(drawText(layout.urlText, urlLeft, url.y + url.fontMm * PDF_DIGIT_HEIGHT / 2, "F1", url.fontMm, pageHeight));
  return commands.join("\n");
}

if (typeof module !== "undefined") {
  module.exports = { buildPageContent, textWidthMm, formatNumber };
}
