// ページモデルを canvas（プレビュー）に描く。PDF と同じ配置（paper.js の layout）で描くので、プレビュー＝印刷の仕上がり
// 主な関数：renderPageToCanvas（ページを描く）／renderBlankPaper（まだ中身がない白い紙）
// 番号・色の四角・枠線の大きさや位置は layout の値（paper.js）をそのまま使い、PDF（pdf_content.js）と同じ値にそろえる
// print_view.js から使われる。ブラウザ専用（canvas を使う）

const RENDER_FONT = "Helvetica, Arial, sans-serif";
const RENDER_URL_COLOR = "#1a1a1a";   // PDF の URL の濃さ（0.1）に近い色
const RENDER_MIN_STROKE_PX = 0.5;     // 枠線の最小の太さ。小さいプレビューで線が消えないように
const RENDER_GRAY_MAX = 255;          // 色の最大値（濃さ 0〜1 を色に直すため）

/**
 * 黒＝1・白＝0 の画素を、白黒の絵（canvas）にする。同じページを何度も描くので、作った絵はモデルに覚えさせる
 * @param {object} model ページモデル
 * @returns {HTMLCanvasElement} 白黒の絵
 */
function getArtCanvas(model) {
  if (model.artCanvas) return model.artCanvas;
  const canvas = document.createElement("canvas");
  canvas.width = model.width;
  canvas.height = model.height;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(model.width, model.height);
  for (let p = 0; p < model.mask.length; p++) {
    const value = model.mask[p] === 1 ? 0 : 255;
    image.data[p * 4] = value;
    image.data[p * 4 + 1] = value;
    image.data[p * 4 + 2] = value;
    image.data[p * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  model.artCanvas = canvas;
  return canvas;
}

/**
 * カラー見本の絵（canvas）。getArtCanvas と同じく覚えさせる
 * @param {object} model ページモデル（model.sample がある）
 * @returns {HTMLCanvasElement} 見本の絵
 */
function getSampleCanvas(model) {
  if (model.sampleCanvas) return model.sampleCanvas;
  const canvas = document.createElement("canvas");
  canvas.width = model.sample.width;
  canvas.height = model.sample.height;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  for (let p = 0; p < canvas.width * canvas.height; p++) {
    image.data[p * 4] = model.sample.rgb[p * 3];
    image.data[p * 4 + 1] = model.sample.rgb[p * 3 + 1];
    image.data[p * 4 + 2] = model.sample.rgb[p * 3 + 2];
    image.data[p * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  model.sampleCanvas = canvas;
  return canvas;
}

// canvas を用紙の大きさに合わせて白く塗り、ペンと「1mm あたりの画素数」を返す
function preparePaper(canvas, pageSize, pixelWidth) {
  const perMm = pixelWidth / pageSize.width;
  canvas.width = Math.round(pixelWidth);
  canvas.height = Math.round(pageSize.height * perMm);
  const pen = canvas.getContext("2d");
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  return { pen, perMm };
}

/**
 * まだ中身がない白い紙を描く（「作っています」の間に出す）
 * @param {HTMLCanvasElement} canvas 描く先
 * @param {{width:number, height:number}} pageSize 用紙の大きさ（mm）
 * @param {number} pixelWidth 描く幅（px）
 */
function renderBlankPaper(canvas, pageSize, pixelWidth) {
  preparePaper(canvas, pageSize, pixelWidth);
}

/**
 * 番号と色の見本表を描く
 * @param {CanvasRenderingContext2D} pen 描くペン
 * @param {object} model ページモデル
 * @param {number} perMm 1mm あたりの画素数
 */
function renderKey(pen, model, perMm) {
  const key = model.layout.key;
  const borderPx = Math.max(RENDER_MIN_STROKE_PX, model.layout.strokes.swatchBorderMm * perMm);
  pen.font = `bold ${model.numberFontMm * perMm}px ${RENDER_FONT}`;
  pen.textAlign = "left";
  pen.textBaseline = "middle";
  model.key.forEach((entry, index) => {
    const x = (key.x + (index % key.cols) * key.cellWidth) * perMm;
    const y = (key.y + Math.floor(index / key.cols) * key.cellHeight + key.swatchTopMm) * perMm;
    const size = key.swatchMm * perMm;
    pen.fillStyle = `rgb(${entry.rgb[0]}, ${entry.rgb[1]}, ${entry.rgb[2]})`;
    pen.fillRect(x, y, size, size);
    pen.strokeStyle = "#000";
    pen.lineWidth = borderPx;
    pen.strokeRect(x, y, size, size);
    pen.fillStyle = "#000";
    pen.fillText(String(entry.number), x + key.numberOffsetMm * perMm, y + size / 2);
  });
}

// カラー見本（絵と枠線）を描く
function renderSample(pen, model, perMm) {
  const box = model.layout.sample;
  const strokes = model.layout.strokes;
  const gray = Math.round(strokes.sampleBorderGray * RENDER_GRAY_MAX);
  pen.drawImage(getSampleCanvas(model), box.x * perMm, box.y * perMm, box.width * perMm, box.height * perMm);
  pen.strokeStyle = `rgb(${gray}, ${gray}, ${gray})`;
  pen.lineWidth = Math.max(RENDER_MIN_STROKE_PX, strokes.sampleBorderMm * perMm);
  pen.strokeRect(box.x * perMm, box.y * perMm, box.width * perMm, box.height * perMm);
}

/**
 * 1ページ分を canvas に描く
 * @param {HTMLCanvasElement} canvas 描く先（大きさはこの関数が決める）
 * @param {object} model print_page.js のページモデル
 * @param {number} pixelWidth 描く幅（px）。高さは用紙の比率で決まる
 */
function renderPageToCanvas(canvas, model, pixelWidth) {
  const layout = model.layout;
  const { pen, perMm } = preparePaper(canvas, layout.page, pixelWidth);
  pen.imageSmoothingEnabled = true;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(getArtCanvas(model), layout.art.x * perMm, layout.art.y * perMm, layout.art.width * perMm, layout.art.height * perMm);
  pen.fillStyle = "#000";
  pen.font = `bold ${model.numberFontMm * perMm}px ${RENDER_FONT}`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const label of model.labels) pen.fillText(label.text, label.xMm * perMm, label.yMm * perMm);
  if (layout.key) renderKey(pen, model, perMm);
  if (model.sample && layout.sample) renderSample(pen, model, perMm);
  pen.fillStyle = RENDER_URL_COLOR;
  pen.font = `${layout.url.fontMm * perMm}px ${RENDER_FONT}`;
  pen.textAlign = "center";
  pen.fillText(layout.urlText, layout.url.x * perMm, layout.url.y * perMm);
}
