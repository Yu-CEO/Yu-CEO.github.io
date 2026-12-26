// 写真 → 線画 → 一区画ずつ色が入る動画。すべて端末の中で処理し、通信はしない
// 入口：流れ（写真を選ぶ→向きを選ぶ→再生・録画→できた）だけを書く。主な関数：drawFrame／play／begin／showChoose
// 使うファイル：angle.js（回り込みの計算）・direction.js（向き）・wait_progress.js（待ち時間）・picture.js（線画と塗る順番）・sound.js（音）・recorder.js（録画）・panels.js（画面の切り替え）
// すべて index.html で app.js より先に読み込む。ここにある const・let（view・work・audio など）は、それらのファイルからも使う
const WIDTH = 720;      // 動画の横幅
const SECONDS = 7;      // 動画の長さ（アオイの声が長いときは伸ばす）。12-01「15秒は長い」で12→7
const COLOR_END = 4.5;  // この秒までに塗り終わる
const AOI_AT = 4.2;    // この秒からアオイの一言（キラキラと重ねて待ち時間を減らす）

const view = document.getElementById("view");
const screen2d = view.getContext("2d");
const statusText = document.getElementById("status");
const saveLink = document.getElementById("save");
const choosePanel = document.getElementById("choose");   // 再生の前：向きを選ぶ
const donePanel = document.getElementById("done");       // 終わったあと：保存・作り直し・別の写真
const waitPanel = document.getElementById("wait");       // 再生中：待ち時間
const errorPanel = document.getElementById("erronly");   // うまく作れなかったとき
const nowText = document.getElementById("now");

let work = null;     // 作った線画・色・塗る順番
let playing = false;
let isRecording = false; // いま録画中か（録画中に「ホームへ」を押したときだけ確認を出すため。home.js が見る）
let pickedDirection = ANGLE.NONE;  // 再生の前に選んだ向き（選ばなければ回り込まない。12-01 の仕様変更）
let savedDirection = ANGLE.NONE;   // いま保存できる動画の向き（最後に再生した向き）
let audio = null;


/* ---------- 描画・音・録画 ---------- */

// 色・線・光をまとめた「絵」を work.frame に描く（吹き出し・キラキラは含まない）
function paintPicture(sec) {
  const { w, h, line, color, when, frame } = work;
  const out = frame.data;
  const finish = Math.min(1, Math.max(0, (sec - COLOR_END - .2) / .8)); // 最後は線を消して仕上がりの絵に
  for (let i = 0; i < w * h; i++) {
    const age = sec - when[i];
    const alpha = age <= 0 ? 0 : Math.min(1, age / .2);
    const flash = age > 0 && age < .35 ? (1 - age / .35) * 90 : 0; // 塗った瞬間に光る
    const shade = (line[i] / 255) * (1 - finish) + finish;
    for (let c = 0; c < 3; c++) {
      const painted = color[i * 4 + c] * (.25 + .75 * shade) + flash;
      out[i * 4 + c] = line[i] * (1 - alpha) + painted * alpha;
    }
    out[i * 4 + 3] = 255;
  }
}

// work.finalPixels（仕上がりの絵）と work.angleFrame（回り込みの1コマを書く場所）を作る。受け取る・返すものなし
// COLOR_END + 2 秒にするのは、光（0.35秒）・線の消え（0.8秒）・キラキラ（2秒）が終わった後の見た目にするため
// 仕上がりの絵を1回だけ作って控えておく（回り込みの全コマがこの絵から作られる）
function makeFinalPicture() {
  paintPicture(COLOR_END + 2); // 光・線が消えきった後の見た目
  work.finalPixels = new Uint8ClampedArray(work.frame.data);
  work.angleFrame = screen2d.createImageData(work.w, work.h);
}

// 1コマを描く。sec＝再生開始からの秒数。work.angleStart を過ぎたら angle.js で描いた回り込みの絵、それより前は塗る場面
// direction＝回り込む向き（ANGLE.RIGHT・ANGLE.LEFT・ANGLE.NONE。NONE は回り込みの場面に入らない）。どちらでも最後にアオイの吹き出しを重ねる（吹き出しは動かさない）。返すものなし
function drawFrame(sec, direction = ANGLE.RIGHT) {
  const { w, h, words, frame } = work;
  if (sec >= work.angleStart && direction !== ANGLE.NONE) { // 最後の「視点が回り込む」場面。動くのは絵だけで、吹き出しは同じ場所に描く
    const cam = cameraAt(sec - work.angleStart);
    renderAngleFrame(work.finalPixels, work.angleFrame.data, w, h, cam, direction);
    screen2d.putImageData(work.angleFrame, 0, 0);
  } else {
    paintPicture(sec);
    screen2d.putImageData(frame, 0, 0);
    drawSparkles(sec - COLOR_END);
  }
  drawAoi(screen2d, w, h, words, sec - AOI_AT);
}

// 塗り終わった瞬間のキラキラ
function drawSparkles(age) {
  if (age < 0 || age > 2) return;
  screen2d.fillStyle = "#fff";
  for (let n = 0; n < 40; n++) {
    const x = (n * 197.3) % work.w;
    const y = (n * 431.7) % work.h;
    const size = Math.max(0, Math.sin((age * 1.6 - (n % 10) * .12) * Math.PI)) * (8 + (n % 5) * 4);
    screen2d.beginPath();
    for (let i = 0; i < 8; i++) {
      const d = i % 2 ? size * .25 : size;
      screen2d.lineTo(x + Math.cos(i * Math.PI / 4) * d, y + Math.sin(i * Math.PI / 4) * d);
    }
    screen2d.fill();
  }
}

/**
 * 再生中に出す状態の文を返す
 * @param {number} direction ANGLE.RIGHT・ANGLE.LEFT・ANGLE.NONE
 * @param {boolean} replay 向きを変えた作り直しか
 * @returns {string} 例：「🎨 色が戻っています…（左から回り込みます）」
 */
function playingText(direction, replay) {
  if (replay) return `${directionName(direction)}の動画を作り直しています`;
  if (direction === ANGLE.NONE) return "🎨 色が戻っています…（回り込みなし）";
  const side = direction === ANGLE.LEFT ? "左" : "右";
  return `🎨 色が戻っています…（${side}から回り込みます）`;
}

// 塗る場面から最後まで、指定の向きで再生しながら録画する。replay＝向きを変えた作り直しか
// 録画し直すので、保存できる動画は最後に再生した向きになる
async function play(direction, replay) {
  if (playing) return;
  playing = true;
  const playDirection = normalizeDirection(direction);
  discardSavedVideo();
  showPanel("wait");
  document.getElementById("rec").hidden = !(window.MediaRecorder && view.captureStream);
  statusText.textContent = playingText(playDirection, replay);
  const voice = await aoiVoice(work.words);
  const pictureEnd = SECONDS; // 塗る場面はいつも同じ長さ。アオイの声は回り込みの最中も続けてよい（待ち時間を短くするため）
  const voiceEnd = AOI_AT + .3 + (voice?.duration ?? 0) + .5; // 声が終わって少し余韻を残す秒
  const length = Math.max(pictureEnd + angleSecondsFor(playDirection), voiceEnd); // 回り込みの分だけのびる（回り込まないときは足さない）。声が長いときは声に合わせる
  work.angleStart = pictureEnd;
  makeFinalPicture();

  const sound = audio.createMediaStreamDestination();
  drawFrame(0, playDirection);
  const recorder = startRecorder(sound);
  isRecording = Boolean(recorder);
  playSound([audio.destination, sound]);
  speak(voice, [audio.destination, sound]);
  const begin = performance.now();

  const step = (now) => {
    const sec = (now - begin) / 1000;
    drawFrame(Math.min(sec, length), playDirection);
    showWait(Math.min(sec, length), length);
    if (sec < length) return requestAnimationFrame(step);
    playing = false;
    isRecording = false;
    recorder?.stop();
    savedDirection = playDirection;
    showPanel("done");
    markDirections(Boolean(recorder));
    statusText.textContent = recorder ? "✨ できました！" : "✨ できました！（この端末は動画の保存に未対応です）";
    burst("confetti");
  };
  requestAnimationFrame(step);
}

/* ---------- 操作 ---------- */

function showStage() {
  document.getElementById("start").hidden = true;
  document.getElementById("printlink").hidden = true;
  document.getElementById("stage").hidden = false;
  discardSavedVideo();
  showPanel("none");
  statusText.textContent = "✏️ 線画を描いています…";
  view.style.visibility = "hidden";
}

// 線画を見せながら、最後の回り込み（左から・回り込まない・右から）を選ばせる（再生の前）。選ばなければ回り込まない
function showChoose() {
  pickedDirection = ANGLE.NONE;
  savedDirection = ANGLE.NONE;
  work.angleStart = Infinity; // 回り込みの前の絵（線画）を出すため
  drawFrame(0);
  view.style.visibility = "";
  statusText.textContent = "最後の回り込み、どうする？";
  showPanel("choose");
  markDirections(true); // 向きを選ぶ画面では「いまの動画」を使わないので、canSave はどちらでもよい（true にしておく）
  document.getElementById("stage").scrollIntoView({ block: "start" }); // ボタンまでスマホの1画面に収めるため、カードを上に寄せる
}

function begin(image) {
  showStage();
  // 画面の表示を先に更新してから、重い計算をする
  setTimeout(() => {
    try {
      work = prepare(image);
      showChoose();
    } catch {
      statusText.textContent = "うまく作れませんでした。別の写真でためしてください。";
      showPanel("error");
    }
  }, 60);
}

// 「別の写真にする」：入口に戻る
function backToStart() {
  document.getElementById("stage").hidden = true;
  document.getElementById("start").hidden = false;
  document.getElementById("printlink").hidden = false;
  burst();
}

// 音はボタンを押した直後に用意しないと鳴らない
function readyAudio() {
  audio ??= new AudioContext();
  audio.resume();
}

// 写真がなくても試せる見本の絵
function sampleImage() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 720, height: 960 });
  const pen = canvas.getContext("2d");
  const circle = (x, y, r, color) => { pen.fillStyle = color; pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.fill(); };
  const sea = pen.createLinearGradient(0, 0, 0, 960);
  sea.addColorStop(0, "#5ec8f2"); sea.addColorStop(.55, "#ffe3a3"); sea.addColorStop(.56, "#2f9fc4"); sea.addColorStop(1, "#176b99");
  pen.fillStyle = sea;
  pen.fillRect(0, 0, 720, 960);
  circle(540, 200, 90, "#ffcf33");
  [[120, 180], [170, 160], [220, 185], [330, 330], [375, 315]].forEach(([x, y]) => circle(x, y, 45, "#ffffff"));
  pen.fillStyle = "#4c9a4a";
  pen.beginPath(); pen.moveTo(0, 540); pen.quadraticCurveTo(200, 300, 430, 540); pen.fill();
  pen.fillStyle = "#e8452c";
  [[360, 560, 40, 280], [560, 560, 40, 280], [290, 560, 380, 42], [330, 640, 300, 30]].forEach((r) => pen.fillRect(...r));
  for (let n = 0; n < 14; n++) circle(40 + (n * 211) % 660, 860 + (n * 37) % 80, 24, n % 2 ? "#ff8fb8" : "#ffd5e5");
  return canvas;
}

document.getElementById("file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  readyAudio();
  try {
    begin(await createImageBitmap(file));
  } catch {
    alert("この写真は読み込めませんでした。JPEG か PNG の写真でためしてください。");
  }
});
document.getElementById("sample").addEventListener("click", () => { readyAudio(); begin(sampleImage()); });
document.getElementById("go").addEventListener("click", () => { readyAudio(); play(pickedDirection, false); });
document.querySelectorAll("[data-pick]").forEach((button) => {
  button.addEventListener("click", () => {
    pickedDirection = directionFromButton(button.dataset.pick);
    markDirections(true);
  });
});
document.querySelectorAll("[data-dir]").forEach((button) => {
  button.addEventListener("click", () => {
    readyAudio();
    play(directionFromButton(button.dataset.dir), true);
  });
});
document.getElementById("other").addEventListener("click", backToStart);
document.getElementById("other-error").addEventListener("click", backToStart);
