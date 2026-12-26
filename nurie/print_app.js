// 印刷用のページの入口：写真を選ぶ→線画を作る→プレビュー→設定を変える→PDFを保存、の流れだけを書く
// 状態（state）を変えて、画面の更新は print_view.js の renderScreen に任せる。計算は print_book.js ほかに任せる
// 通信はしない（写真はこの端末の中だけで処理）。ブラウザ専用

const state = {
  lang: "ja",
  paper: "a4",
  paperTouched: false, // 自分で用紙を選んだか（選んだあとは、言語を変えても用紙を変えない）
  style: "free",       // "free"（自由に塗る）か "number"（数字つき）
  colors: 16,          // 数字つきの色の数（8・16・24）
  amount: 1,           // 線の量 0少なめ・1ふつう・2多め
  thick: true,         // 線の太さ 太い（初期）／細い
  sample: false,       // カラー見本を入れるか（初期は入れない）
  phase: "start",      // "start"（写真を選ぶ前）／"making"（線画を作っている）／"ready"（プレビューが出ている）／"saving"（PDFを作っている）
  photos: [],          // 選んだ写真（選んだ順）。読めない写真は ok:false
  current: 0,          // プレビューに出している写真の番号
  model: null,         // プレビュー中のページモデル
  pickError: null,     // 写真を選ぶ所のエラーのキー（"errRead"・"errMany"）
  notice: null,        // 作業中のお知らせ { kind: "partial" | "saved" | "saveError", index? }
  previewMs: 0,        // 直前のプレビューを作るのにかかった時間（保存の細かさを決めるのに使う）
  saveDone: 0,         // 保存中に作り終えたページ数
};

const screenHandlers = { onSelectPage: showPage, onRetry: saveBook };

// 画面を更新する。返すものなし
function refresh() {
  renderScreen(state, screenHandlers);
}

// 画面に「作っています」を出す時間をつくってから重い計算に入る
async function startMaking() {
  state.phase = "making";
  state.model = null;
  refresh();
  await waitForScreen();
}

// 今の設定でプレビュー（現在のページ）を作り直す。作れなかったら写真を選ぶ画面にもどす。受け取るものなし・返すものなし（state を書き換えて画面を更新する）
async function rebuildPreview() {
  await startMaking();
  try {
    const startedAt = performance.now();
    state.model = await buildPageFor(state.photos[state.current], state, BOOK_PREVIEW_PX_PER_MM);
    state.previewMs = performance.now() - startedAt;
    state.phase = "ready";
  } catch (error) {
    state.photos = [];
    state.pickError = "errRead";
    state.phase = "start";
  }
  refresh();
}

/**
 * 写真を選んだとき：枚数の上限→読めるか確認→最初の写真のプレビュー。返すものなし
 * @param {Event} event ファイル選びの change イベント（選んだファイルが入っている）
 */
async function onFilesChosen(event) {
  const files = Array.from(event.target.files);
  event.target.value = ""; // 同じ写真をもう一度選んでも反応するように
  if (files.length === 0) return;
  state.pickError = null;
  state.notice = null;
  if (!isPhotoCountAllowed(files.length)) {
    state.pickError = "errMany";
    refresh();
    return;
  }
  state.photos = files.map((file) => ({ file, ...BOOK_UNKNOWN_PHOTO_SIZE, ok: true }));
  state.current = 0;
  await startMaking();
  state.photos = await loadPhotoList(files);
  const firstReadable = state.photos.findIndex((photo) => photo.ok);
  if (firstReadable < 0) {
    state.photos = [];
    state.pickError = "errRead";
    state.phase = "start";
    refresh();
    return;
  }
  const firstBad = state.photos.findIndex((photo) => !photo.ok);
  if (firstBad >= 0) state.notice = { kind: "partial", index: firstBad + 1 };
  state.current = firstReadable;
  await rebuildPreview();
}

/**
 * ページ一覧を押したとき：そのページを表示する。返すものなし
 * @param {number} index state.photos の中の番号
 */
async function showPage(index) {
  state.current = index;
  await rebuildPreview();
}

/**
 * 設定ボタンを押したとき：値を変えて、プレビューを作り直す。返すものなし
 * @param {string} name 設定の名前（"style"・"colors"・"amount"・"thick"・"paper"・"sample" のどれか。ボタンの data-opt）
 * @param {string} value 押したボタンの値（文字。例："1"・"a4"・"number"。ボタンの data-v）
 */
async function onOptionChosen(name, value) {
  if (name === "style") state.style = value;
  if (name === "colors") state.colors = Number(value);
  if (name === "amount") state.amount = Number(value);
  if (name === "thick") state.thick = value === "1";
  if (name === "sample") state.sample = value === "1";
  if (name === "paper") {
    state.paper = value;
    state.paperTouched = true;
  }
  if (state.notice && state.notice.kind !== "partial") state.notice = null; // 設定を変えたら「保存しました」を消す
  await rebuildPreview();
}

/**
 * 言語ボタンを押したとき：文字を切り替える。用紙は、自分で選ぶ前だけ言語に合わせる（日本語A4・英語Letter）。返すものなし
 * @param {string} language "ja" か "en"
 */
async function onLanguageChosen(language) {
  state.lang = language;
  const paperBefore = state.paper;
  if (!state.paperTouched) state.paper = defaultPaperFor(language);
  if (state.phase === "ready" && state.paper !== paperBefore) await rebuildPreview();
  else refresh();
}

// 「PDFを保存」：読める写真すべてを1冊の PDF にして端末に保存する
async function saveBook() {
  const readable = state.photos.filter((photo) => photo.ok);
  state.notice = null;
  state.saveDone = 0;
  state.phase = "saving";
  refresh();
  try {
    const blob = await buildPdfBlob(readable, state, (done) => {
      state.saveDone = done;
      refresh();
    }, savePxPerMm(state.previewMs));
    downloadBlob(blob, pdfFileName(state.paper, readable.length));
    state.notice = { kind: "saved" };
  } catch (error) {
    state.notice = { kind: "saveError" };
  }
  state.phase = "ready";
  refresh();
}

// 「別の写真にする」：最初の画面にもどす
function backToStart() {
  state.phase = "start";
  state.photos = [];
  state.model = null;
  state.notice = null;
  state.pickError = null;
  refresh();
  window.scrollTo(0, 0);
}

// 画面のボタンに動きをつける
function bindEvents() {
  $("file").addEventListener("change", onFilesChosen);
  $("save").addEventListener("click", saveBook);
  $("again").addEventListener("click", backToStart);
  document.querySelectorAll("#langsw button").forEach((button) => {
    button.addEventListener("click", () => onLanguageChosen(button.dataset.lang));
  });
  document.querySelectorAll(".seg").forEach((group) => {
    group.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      onOptionChosen(group.dataset.opt, button.dataset.v);
    });
  });
  window.addEventListener("resize", () => { if (state.phase === "ready") refresh(); });
}

state.lang = pickLanguage(location.search, navigator.language);
state.paper = defaultPaperFor(state.lang);
bindEvents();
bindZoom(() => (state.phase === "ready" && state.model ? { model: state.model, language: state.lang } : null));
refresh();
