// 1ページ分の「線画・番号・見本表・カラー見本」を作って、まとめた入れ物（ページモデル）を返す。画面なし・計算だけ
// 主な関数：buildPageModel
// 流れ：自由に塗る＝線の位置→太さをそろえる／数字つき＝色をまとめる→領域→境目の線と番号
// print_book.js から使われる。出来上がったページモデルは print_render.js（プレビュー）と pdf_content.js（PDF）が同じものを使う。ブラウザでは globals、テストでは require で読み込む
if (typeof require !== "undefined") {
  var { makeLineMask } = require("./print_lineart.js");
  var { shapeLines, lineWidthMm } = require("./line_width.js");
  var { quantizeColors, halveImage } = require("./color_steps.js");
  var { buildNumberAreas, doubleMask } = require("./number_areas.js");
  var { makeNumbering } = require("./number_key.js");
  var { sampleSizePx, makeSampleImage } = require("./color_sample.js");
}

const PAGE_SPECK_MM2 = 1.0;                      // これより小さい黒い点はゴミとして消す（面積 mm²）
const PAGE_AREA_SCALE = 2;                       // 数字つきの領域づくり（色のまとめ・領域・番号の位置）は、縦横を半分にした画像で行う。重い計算の画素数が4分の1になり、スマホでも間に合う
const PAGE_PIXEL_CENTER = 0.5;                   // 画素の「真ん中」（画素の番号 x は、x から x+1 の幅をもつので、真ん中は x+0.5）
const PAGE_MIN_RADIUS_MM = [3.5, 2.8, 2.5];      // 番号を置ける領域の最小の半径（少なめ／ふつう／多め）。線の量が多いほど細かい領域まで残す。線の太さの半分は別に足す

/**
 * 1ページ分のモデルを作る
 * @param {{rgba:Uint8ClampedArray, width:number, height:number}} photo 写真の画素。大きさは layout.artPx と同じにそろえておく
 * @param {object} layout paper.js の layoutPage の結果
 * @param {{numbered:boolean, colorCount:number, amount:number, thick:boolean, sample:boolean}} settings 設定
 * @returns {object} layout・mask（黒＝1）・width・height・labels（番号の位置 mm）・key（見本表）・sample（カラー見本）
 */
function buildPageModel(photo, layout, settings) {
  const model = {
    layout, width: photo.width, height: photo.height, numbered: settings.numbered,
    numberFontMm: layout.numberFontMm, labels: [], key: [], sample: null,
  };
  if (settings.numbered) {
    fillNumberedPage(model, photo, settings);
  } else {
    const speckPixels = Math.round(PAGE_SPECK_MM2 * layout.pxPerMm * layout.pxPerMm);
    const lines = makeLineMask(photo.rgba, photo.width, photo.height, settings.amount, speckPixels);
    model.mask = shapeLines(lines, photo.width, photo.height, settings.thick, layout.pxPerMm);
  }
  if (settings.sample && layout.sample) {
    const size = sampleSizePx(layout.sample.width, layout.sample.height);
    const rgb = makeSampleImage(photo.rgba, photo.width, photo.height, size.width, size.height);
    model.sample = { width: size.width, height: size.height, rgb };
  }
  return model;
}

// 数字つきのページの中身（境目の線・番号・見本表）を model に入れる。返すものなし
function fillNumberedPage(model, photo, settings) {
  const small = halveImage(photo.rgba, photo.width, photo.height);
  const { labels: colorLabels, palette } = quantizeColors(small.rgba, small.width, small.height, settings.colorCount);
  const lineMm = lineWidthMm(settings.thick);
  const minRadiusMm = PAGE_MIN_RADIUS_MM[Math.min(PAGE_MIN_RADIUS_MM.length - 1, Math.max(0, settings.amount))] + lineMm / 2;
  const minRadiusPx = (minRadiusMm * model.layout.pxPerMm) / PAGE_AREA_SCALE;
  const areas = buildNumberAreas(colorLabels, small.width, small.height, minRadiusPx);
  // 境目の線は元の大きさに引き伸ばしてから、線画と同じ方法で太さをそろえる（細くして、太らせる）
  const boundary = doubleMask(areas.boundary, small.width, small.height, photo.width, photo.height);
  model.mask = shapeLines(boundary, photo.width, photo.height, settings.thick, model.layout.pxPerMm);
  const numbering = makeNumbering(areas.labels, palette);
  model.key = numbering.key;
  const mmPerPx = model.layout.art.width / photo.width;
  model.labels = areas.labels.map((label) => ({
    xMm: model.layout.art.x + (label.x + PAGE_PIXEL_CENTER) * PAGE_AREA_SCALE * mmPerPx,
    yMm: model.layout.art.y + (label.y + PAGE_PIXEL_CENTER) * PAGE_AREA_SCALE * mmPerPx,
    text: String(numbering.numberOf.get(label.color)),
  }));
}

if (typeof module !== "undefined") {
  module.exports = { buildPageModel };
}
