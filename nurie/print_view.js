// 印刷用のページの画面の更新（文字・ボタンの印・お知らせ・プレビュー・処理中の表示）。計算はしない
// 主な関数：renderScreen（state の内容を画面に反映する）／ほかは renderScreen が使う小さな部品
// print_app.js から使われる。文字は print_words.js、プレビューの絵は print_render.js、配置は paper.js
// ブラウザ専用（document を使う）

const VIEW_PREVIEW_PADDING_PX = 28;     // 紙の下敷きの内側の余白（左右の合計）
const VIEW_PREVIEW_MIN_HEIGHT_PX = 320; // プレビューの高さの下限
const VIEW_PREVIEW_MAX_HEIGHT_PX = 620; // プレビューの高さの上限（スマホで設定ボタンが見える高さにするため）
const VIEW_PREVIEW_SCREEN_RATIO = 0.62; // 画面の高さに対するプレビューの高さ
const VIEW_PREVIEW_MIN_WIDTH_PX = 160;
const VIEW_PIXEL_BOOST = 1.5;           // プレビューを少し細かく描く倍率（文字の番号が読めるように）
const VIEW_THUMB_LONG_PX = 84;          // ページ一覧の小さな紙の描く大きさ（px）
const VIEW_THUMB_CSS_WIDTH = { landscape: 44, portrait: 32 }; // ページ一覧の小さな紙の表示の幅（px）。横長のほうを広くして、縦横の違いが見えるように
const VIEW_MAX_PIXEL_RATIO = 2;          // 画面の細かさ（devicePixelRatio）の上限。これ以上は描く量が増えるだけで見た目が変わらないため

const $ = (id) => document.getElementById(id);

// 画面の文字をすべて今の言語にする。返すものなし
function applyTexts(language) {
  document.documentElement.lang = language;
  document.title = printText(language, "pageTitle");
  document.querySelector('meta[name="description"]').setAttribute("content", printText(language, "metaDescription"));
  document.querySelectorAll("[data-t]").forEach((element) => {
    element.textContent = printText(language, element.dataset.t);
  });
  document.querySelectorAll("[data-dims]").forEach((element) => {
    element.textContent = paperDimensionsText(language, element.dataset.dims, false);
  });
  document.querySelectorAll("#langsw button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.lang === language));
  });
}

// お知らせの箱（#workmsg など）に、太い1行と補足（任意）を入れる。kind は "err"（エラー）か "ok"（保存できた）
function fillMessage(box, kind, mainText, subText) {
  box.className = `msg ${kind}`;
  box.textContent = "";
  const main = document.createElement(kind === "ok" ? "b" : "span");
  main.textContent = mainText;
  box.appendChild(main);
  if (subText) {
    const sub = document.createElement(kind === "ok" ? "span" : "small");
    sub.textContent = subText;
    box.appendChild(sub);
  }
  box.setAttribute("role", kind === "err" ? "alert" : "status");
}

// 写真を選ぶ所のエラー（読めない・11枚以上）
function renderPickError(state) {
  const box = $("pickerr");
  box.hidden = !state.pickError;
  if (!state.pickError) return;
  const key = state.pickError;
  fillMessage(box, "err", printText(state.lang, key), printText(state.lang, `${key}Sub`));
}

/**
 * 作業中の画面の上のお知らせ（一部読めない・保存できた・PDFを作れなかった）を出す。返すものなし
 * @param {object} state 画面の状態（state.notice に種類が入っている）
 * @param {number} readableCount 読めた写真の枚数
 * @param {string} fileName 保存するファイル名
 * @param {Function} onRetry 「もう一度ためす」を押したときの動き
 */
function renderNotice(state, readableCount, fileName, onRetry) {
  const box = $("workmsg");
  const notice = state.notice;
  box.hidden = !notice;
  if (!notice) return;
  const language = state.lang;
  if (notice.kind === "partial") {
    fillMessage(box, "err", printText(language, "errPartial", notice.index), printText(language, "errPartialSub", readableCount));
  } else if (notice.kind === "saved") {
    fillMessage(box, "ok", `✓ ${printText(language, "savedDone")}：${fileName}`, printText(language, "printTip"));
  } else {
    fillMessage(box, "err", printText(language, "errSave"), printText(language, "errSaveSub"));
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "sub";
    retry.textContent = printText(language, "retry");
    retry.addEventListener("click", onRetry);
    box.appendChild(retry);
  }
}

// 設定ボタンの「選ばれている」印と、数字つきのときだけ出す色の数
function renderOptions(state) {
  const chosen = {
    style: state.style, colors: String(state.colors), amount: String(state.amount),
    thick: state.thick ? "1" : "0", paper: state.paper, sample: state.sample ? "1" : "0",
  };
  document.querySelectorAll(".seg").forEach((group) => {
    group.querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-pressed", String(chosen[group.dataset.opt] === button.dataset.v));
    });
  });
  $("colorsbox").hidden = state.style !== "number";
  $("zoomnote").hidden = state.style !== "number"; // 数字つきのときだけ、番号は印刷で読めること・タップで拡大できることを知らせる
  $("samplenote").hidden = !state.sample; // 見本を「入れる」のときだけ、元の写真が紙に入ることを知らせる
}

// 2枚以上のときの、選んだ順のページ一覧。押すとそのページを表示する（読めない写真は「読めません」）
function renderThumbs(state, onSelect) {
  const book = state.photos.length > 1;
  $("bookbox").hidden = !book;
  if (!book) return;
  const box = $("thumbs");
  box.textContent = "";
  let readableNumber = 0;
  state.photos.forEach((photo, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "thumb";
    const caption = document.createElement("span");
    if (!photo.ok) {
      button.classList.add("bad");
      button.disabled = true;
      caption.textContent = `${index + 1} ${printText(state.lang, "unreadable")}`;
      button.appendChild(caption);
      box.appendChild(button);
      return;
    }
    readableNumber++;
    const canvas = document.createElement("canvas");
    renderBlankPaper(canvas, pageSizeMm(state.paper, isLandscape(photo.width, photo.height)), VIEW_THUMB_LONG_PX);
    const shape = isLandscape(photo.width, photo.height) ? "landscape" : "portrait";
    canvas.style.width = `${VIEW_THUMB_CSS_WIDTH[shape]}px`;
    caption.textContent = String(index + 1);
    button.append(canvas, caption);
    button.setAttribute("aria-label", printText(state.lang, "pageLabel", readableNumber));
    button.setAttribute("aria-current", String(index === state.current));
    button.addEventListener("click", () => onSelect(index));
    box.appendChild(button);
  });
}

// プレビューの紙を描く。モデルがまだ無いとき（作っている間）は白い紙だけ
function renderPreview(state) {
  const photo = state.photos[state.current] || state.photos.find((p) => p.ok) || BOOK_UNKNOWN_PHOTO_SIZE;
  const landscape = isLandscape(photo.width, photo.height);
  const pageSize = pageSizeMm(state.paper, landscape);
  const ratio = pageSize.height / pageSize.width;
  const available = $("paper").parentElement.clientWidth - VIEW_PREVIEW_PADDING_PX;
  const maxHeight = Math.max(VIEW_PREVIEW_MIN_HEIGHT_PX, Math.min(window.innerHeight * VIEW_PREVIEW_SCREEN_RATIO, VIEW_PREVIEW_MAX_HEIGHT_PX));
  const cssWidth = Math.max(VIEW_PREVIEW_MIN_WIDTH_PX, Math.min(available, maxHeight / ratio));
  const canvas = $("paper");
  const pixelWidth = cssWidth * Math.min(VIEW_MAX_PIXEL_RATIO, window.devicePixelRatio || 1) * VIEW_PIXEL_BOOST;
  if (state.model) renderPageToCanvas(canvas, state.model, pixelWidth);
  else renderBlankPaper(canvas, pageSize, pixelWidth);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssWidth * ratio}px`;
  const orientation = printText(state.lang, landscape ? "landscape" : "portrait");
  const dimensions = paperDimensionsText(state.lang, state.paper, landscape);
  let info = printText(state.lang, "paperInfo", PAPER_SIZES[state.paper].name, orientation, dimensions);
  const readable = state.photos.filter((p) => p.ok);
  if (readable.length > 1) {
    const position = readable.indexOf(state.photos[state.current]) + 1;
    info += `${state.lang === "ja" ? "・" : " · "}${printText(state.lang, "pageOf", position, readable.length)}`;
  }
  $("paperinfo").textContent = info;
  canvas.setAttribute("aria-label", `${printText(state.lang, "previewAlt")}：${info}`);
}

// 処理中の表示（作っています／PDFを作っています 3/5）と、ボタンを押せなくする（2度押し防止）
function renderBusy(state, readableCount) {
  const busy = state.phase === "making" || state.phase === "saving";
  document.querySelectorAll("button:not(.bad), #file").forEach((element) => { element.disabled = busy; });
  $("pick").setAttribute("aria-disabled", String(busy));
  $("busy").hidden = !busy;
  $("busybar").hidden = state.phase !== "saving";
  if (state.phase === "making") $("busytext").textContent = printText(state.lang, "making");
  if (state.phase === "saving") {
    $("busytext").textContent = `${printText(state.lang, "saving")} ${printText(state.lang, "pageOf", Math.max(1, state.saveDone), readableCount)}`;
    $("busyfill").style.width = `${readableCount ? (state.saveDone / readableCount) * 100 : 0}%`;
  }
}

/**
 * state の内容を画面に反映する
 * @param {object} state print_app.js の状態
 * @param {{onSelectPage:Function, onRetry:Function}} handlers ページ一覧・「もう一度ためす」を押したときの動き
 */
function renderScreen(state, handlers) {
  applyTexts(state.lang);
  const working = state.phase !== "start";
  $("pickcard").hidden = working;
  $("workcard").hidden = !working;
  renderPickError(state);
  if (!working) { renderBusy(state, 0); return; }
  const readableCount = state.photos.filter((photo) => photo.ok).length;
  const fileName = pdfFileName(state.paper, readableCount);
  renderNotice(state, readableCount, fileName, handlers.onRetry);
  renderOptions(state);
  $("save").textContent = printText(state.lang, state.notice && state.notice.kind === "saved" ? "saveAgain" : "save");
  $("fname").textContent = printText(state.lang, "fileName", fileName, readableCount);
  renderPreview(state);
  renderThumbs(state, handlers.onSelectPage);
  renderBusy(state, readableCount);
}
