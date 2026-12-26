// 複数の写真を1ページずつ作って、1冊の PDF にまとめる。1ページ作るたびに前のページのデータは捨てる（メモリを溜めない）
// 主な関数：loadPhotoList（選んだ写真を調べる）／buildPageFor（1ページ分のモデルを作る）／buildPdfBlob（全ページを PDF にする）／settingsToLayout（設定→配置）
// print_app.js から使われる。写真の読み込みは print_decode.js、ページは print_page.js、PDF は pdf_writer.js
// 写真は File のまま持ち、作るときに1枚ずつ読み直す（10枚をまるごとメモリに置かないため）。ブラウザで動く（テストでは枚数の判定だけ使う）

const BOOK_MAX_PHOTOS = 10; // 一度に選べる写真の枚数の上限（スマホのメモリを守るため）
const BOOK_UNKNOWN_PHOTO_SIZE = { width: 3, height: 4 }; // 大きさを調べ終わる前は、縦長（3:4）の紙として白い紙を出すため
const BOOK_PREVIEW_PX_PER_MM = 3.5; // プレビューを作る細かさ（px/mm）。本番（7px/mm）の半分＝画素数は4分の1で、スマホでも数秒以内に出る。保存のときだけ本番の細かさで作り直す
const BOOK_FULL_PX_PER_MM = 7;       // 保存の細かさの上限（px/mm。paper.js の PX_PER_MM と同じ。速い端末ではこの細かさで保存する）
const BOOK_MIN_PX_PER_MM = 4.5;      // 保存の細かさの下限。これ以下だと印刷で線がぎざぎざに見えるため（約114dpi）
const BOOK_SAVE_BUDGET_MS = 4000;    // 1ページの保存にかけたい時間の目安（5秒の基準に余裕を持たせた値）
const BOOK_YIELD_MS = 20;   // 1ページ作るごとに画面へ制御を戻す時間（バーや「作っています」が動くように）

/**
 * 一度に選んだ枚数が使える範囲か（1〜10枚）
 * @param {number} count 選んだ枚数
 * @returns {boolean} 使えるなら true。例：isPhotoCountAllowed(11) → false
 */
function isPhotoCountAllowed(count) {
  return count >= 1 && count <= BOOK_MAX_PHOTOS;
}

/**
 * 保存の細かさを決める。プレビューを作るのにかかった時間から、本番の細かさで作ると何秒かかるかを見積もり、
 * 遅い端末（スマホなど）では細かさを少し下げて、1ページ4秒以内を目指す。速い端末では本番の細かさ（7px/mm）のまま
 * @param {number} previewMs 直前にプレビュー1ページを作るのにかかった時間（ミリ秒）
 * @returns {number} 保存で使う細かさ（px/mm）。例：速い端末 → 7／とても遅い端末 → 4.5
 */
function savePxPerMm(previewMs) {
  const areaRatio = (BOOK_FULL_PX_PER_MM / BOOK_PREVIEW_PX_PER_MM) ** 2; // 計算の重さは画素数（細かさの2乗）に比例する
  const predictedMs = previewMs * areaRatio;
  if (!(predictedMs > BOOK_SAVE_BUDGET_MS)) return BOOK_FULL_PX_PER_MM;
  const scaled = BOOK_FULL_PX_PER_MM * Math.sqrt(BOOK_SAVE_BUDGET_MS / predictedMs);
  return Math.max(BOOK_MIN_PX_PER_MM, Math.min(BOOK_FULL_PX_PER_MM, scaled));
}

// 画面を更新する時間をつくる
function waitForScreen() {
  return new Promise((resolve) => setTimeout(resolve, BOOK_YIELD_MS));
}

/**
 * 選んだファイルを1つずつ調べて、読めるかどうかと大きさを返す。読めない写真があっても止まらない
 * @param {File[]} files 選んだファイル（選んだ順）
 * @returns {Promise<{file:File, width:number, height:number, ok:boolean}[]>} 選んだ順のリスト
 */
async function loadPhotoList(files) {
  const list = [];
  for (const file of files) {
    try {
      const size = await readPhotoSize(file);
      const usable = isPrintablePhotoSize(size.width, size.height); // 極端に細長い写真は「読めない」扱いにして、ほかの写真で1冊を作れるようにする
      list.push({ file, width: size.width, height: size.height, ok: usable });
    } catch (error) {
      list.push({ file, width: 0, height: 0, ok: false });
    }
  }
  return list;
}

/**
 * 画面の設定（state）から、paper.js の layoutPage に渡す形にする
 * @param {{width:number, height:number}} photo 写真の大きさ
 * @param {object} settings 設定（paper・style・colors・sample）
 * @param {number} [pxPerMm] 線画の細かさ（省略すると本番の細かさ）
 * @returns {object} layoutPage の結果
 */
function settingsToLayout(photo, settings, pxPerMm) {
  return layoutPage({
    paper: settings.paper,
    photoWidth: photo.width,
    photoHeight: photo.height,
    numbered: settings.style === "number",
    colorCount: settings.colors,
    sample: settings.sample,
    pxPerMm,
  });
}

/**
 * 1枚の写真から1ページ分のモデルを作る
 * @param {{file:File, width:number, height:number}} photo 調べ済みの写真
 * @param {object} settings 設定（paper・style・colors・amount・thick・sample）
 * @param {number} [pxPerMm] 線画の細かさ。プレビューは BOOK_PREVIEW_PX_PER_MM、保存は省略（本番の細かさ）
 * @returns {Promise<object>} print_page.js のページモデル
 */
async function buildPageFor(photo, settings, pxPerMm) {
  const layout = settingsToLayout(photo, settings, pxPerMm);
  const pixels = await decodePhotoPixels(photo.file, layout.artPx.width, layout.artPx.height);
  return buildPageModel(pixels, layout, {
    numbered: settings.style === "number",
    colorCount: settings.colors,
    amount: settings.amount,
    thick: settings.thick,
    sample: settings.sample,
  });
}

/**
 * 読める写真すべてを、選んだ順に1冊の PDF にする
 * @param {{file:File, width:number, height:number}[]} photos 読める写真だけのリスト
 * @param {object} settings 設定
 * @param {function(number, number):void} onProgress 1ページできるたびに（できた数, 全部の数）で呼ばれる
 * @param {number} pxPerMm 保存の細かさ（savePxPerMm で決めた値）
 * @returns {Promise<Blob>} PDF
 */
async function buildPdfBlob(photos, settings, onProgress, pxPerMm) {
  const writer = createPdfWriter();
  for (let i = 0; i < photos.length; i++) {
    await waitForScreen();
    const model = await buildPageFor(photos[i], settings, pxPerMm); // プレビューは粗いので、保存では作り直す
    writer.addPage(model);
    onProgress(i + 1, photos.length);
  }
  return new Blob(writer.finish(), { type: "application/pdf" });
}

if (typeof module !== "undefined") {
  module.exports = { BOOK_MAX_PHOTOS, isPhotoCountAllowed, savePxPerMm };
}
