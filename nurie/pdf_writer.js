// 外部ライブラリなしで PDF を書く（最小の PDF）。1ページずつ足していき、最後に1つのファイルにする。画面なし
// 主な関数：createPdfWriter（addPage で1ページ足す／finish で全体のバイト列を返す）
// 中身：用紙の大きさ（MediaBox）・線画（白黒1ビット画像）・カラー見本（RGB画像）・文字（標準フォント Helvetica）だけ。撮影場所などの情報（EXIF）や作成者名は入れない
// print_book.js から使われる。ブラウザでは globals、テストでは require で読み込む
if (typeof require !== "undefined") {
  var { mmToPt } = require("./paper.js");
  var { packMaskToBits, runLengthEncode } = require("./pdf_image.js");
  var { buildPageContent, formatNumber } = require("./pdf_content.js");
}

const PDF_HEADER_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x0A, 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]; // "%PDF-1.4" の行と、「中にバイナリを含む」ことを示す印の行
const PDF_CATALOG_ID = 1;    // PDF の目次（Catalog）の部品番号
const PDF_PAGES_ID = 2;      // ページの一覧の部品番号
const PDF_FONT_ID = 3;       // 標準フォント Helvetica の部品番号（名前 F1。URL に使う）
const PDF_BOLD_FONT_ID = 4;  // 標準フォント Helvetica-Bold の部品番号（名前 F2。番号に使う）
const PDF_FIRST_FREE_ID = 5; // 5 番からが、ページごとの部品（ページ・描き方・画像）

// バイト列（Uint8Array）の並びを1つにつなぐ（テストで PDF 全体を調べるときに使う。画面では Blob に直接渡すので使わない）
function concatBytes(parts) {
  let total = 0;
  for (const part of parts) total += part.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * PDF を書く人を作る
 * @returns {{addPage:Function, finish:Function}}
 *   addPage(model)＝1ページ足す（ページモデルは足したあと捨ててよい）／finish()＝全体のバイト列の配列を返す
 */
function createPdfWriter() {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = []; // 部品番号 → ファイルの先頭からの位置（目次の表に書く）
  const pageIds = [];
  const file = { length: 0, nextId: PDF_FIRST_FREE_ID };

  // 文字かバイト列をファイルの末尾に足す。返すものなし
  function write(data) {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    parts.push(bytes);
    file.length += bytes.length;
  }

  // 部品を1つ書く。stream（データ本体）を渡すと、辞書のあとに本体をつける。返すものなし
  function writeObject(id, dictionary, stream) {
    offsets[id] = file.length;
    if (!stream) {
      write(`${id} 0 obj\n${dictionary}\nendobj\n`);
      return;
    }
    const head = dictionary.replace(/>>$/, `/Length ${stream.length} >>`);
    write(`${id} 0 obj\n${head}\nstream\n`);
    write(stream);
    write("\nendstream\nendobj\n");
  }

  // 画像の部品を書く（データはランレングスで圧縮）。返すものなし
  function writeImage(id, width, height, colorSpace, bitsPerComponent, data) {
    const dictionary = `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /${colorSpace} /BitsPerComponent ${bitsPerComponent} /Filter /RunLengthDecode >>`;
    writeObject(id, dictionary, runLengthEncode(data));
  }

  write(new Uint8Array(PDF_HEADER_BYTES));

  /**
   * 1ページ足す（ページ・描き方・線画の画像・あればカラー見本の画像を書く）
   * @param {object} model print_page.js のページモデル
   */
  function addPage(model) {
    const pageId = file.nextId++;
    const contentId = file.nextId++;
    const artId = file.nextId++;
    const sampleId = model.sample ? file.nextId++ : 0;
    const size = model.layout.page;
    const mediaBox = `[0 0 ${formatNumber(mmToPt(size.width))} ${formatNumber(mmToPt(size.height))}]`;
    const fonts = `<< /F1 ${PDF_FONT_ID} 0 R /F2 ${PDF_BOLD_FONT_ID} 0 R >>`;
    const images = `/ImArt ${artId} 0 R` + (sampleId ? ` /ImSample ${sampleId} 0 R` : "");
    const resources = `<< /Font ${fonts} /XObject << ${images} >> >>`;
    writeObject(pageId, `<< /Type /Page /Parent ${PDF_PAGES_ID} 0 R /MediaBox ${mediaBox} /Resources ${resources} /Contents ${contentId} 0 R >>`);
    writeObject(contentId, "<< >>", encoder.encode(buildPageContent(model)));
    writeImage(artId, model.width, model.height, "DeviceGray", 1, packMaskToBits(model.mask, model.width, model.height));
    if (sampleId) writeImage(sampleId, model.sample.width, model.sample.height, "DeviceRGB", 8, model.sample.rgb);
    pageIds.push(pageId);
  }

  // 最後に、フォント・ページの一覧・目次を書く。返すものなし
  function writeFixedObjects() {
    writeObject(PDF_FONT_ID, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    writeObject(PDF_BOLD_FONT_ID, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids = pageIds.map((id) => `${id} 0 R`).join(" ");
    writeObject(PDF_PAGES_ID, `<< /Type /Pages /Kids [${kids}] /Count ${pageIds.length} >>`);
    writeObject(PDF_CATALOG_ID, `<< /Type /Catalog /Pages ${PDF_PAGES_ID} 0 R >>`);
  }

  // 各部品の位置の表（xref）と、最後の決まり文句（trailer）を書く。返すものなし
  function writeTrailer() {
    const xrefStart = file.length;
    const lines = [`xref\n0 ${file.nextId}\n0000000000 65535 f \n`];
    for (let id = 1; id < file.nextId; id++) {
      lines.push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
    }
    const trailer = `trailer\n<< /Size ${file.nextId} /Root ${PDF_CATALOG_ID} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
    write(lines.join("") + trailer);
  }

  /**
   * ファイルを完成させる
   * @returns {Uint8Array[]} PDF 全体（バイト列の並び。new Blob(...) にそのまま渡せる）
   */
  function finish() {
    writeFixedObjects();
    writeTrailer();
    return parts;
  }

  return { addPage, finish };
}

if (typeof module !== "undefined") {
  module.exports = { createPdfWriter, concatBytes };
}
