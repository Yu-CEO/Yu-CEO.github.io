// 録画と保存リンク：画面と音をまとめて録画し、できた動画を保存ボタンに結びつける
// 主な関数：startRecorder（録画開始）／offerDownload（保存リンクを新しい動画に）／discardSavedVideo（古い動画を捨てる）
// app.js の play・showStage から使われる。view・saveLink は app.js のもの、fixMp4Duration は mp4_duration.js のものを使う

// 画面と音をまとめて録画する。対応していない端末では null
function startRecorder(sound) {
  if (!window.MediaRecorder || !view.captureStream) return null;
  const type = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) return null;
  const stream = new MediaStream([...view.captureStream(30).getTracks(), ...sound.stream.getTracks()]);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  let startedAt = 0;
  recorder.onstop = () => saveFixed(new Blob(chunks, { type }), (performance.now() - startedAt) / 1000);
  recorder.start();
  startedAt = performance.now();
  return recorder;
}

// mp4 なら長さの情報を本当の録画時間に直してから、保存リンクにする（iPhone で長さが数時間と出るのを防ぐ）
// 直せなかったときは、録画したままの動画を出す。seconds＝録画していた秒数
async function saveFixed(blob, seconds) {
  if (!blob.type.includes("mp4")) return offerDownload(blob);
  try {
    const { bytes } = fixMp4Duration(new Uint8Array(await blob.arrayBuffer()), seconds);
    offerDownload(new Blob([bytes], { type: blob.type }));
  } catch (e) {
    offerDownload(blob);
  }
}

// 録画できた動画を保存リンクにする。古い動画は捨てる。返すものなし
function offerDownload(blob) {
  discardSavedVideo();
  saveLink.href = URL.createObjectURL(blob);
  saveLink.download = `nurie.${blob.type.includes("mp4") ? "mp4" : "webm"}`;
  saveLink.hidden = false;
}

// 保存用の古い動画を捨てる（向きを変えて録画し直すとき、古い向きの動画が残らないようにする）
function discardSavedVideo() {
  if (saveLink.href) URL.revokeObjectURL(saveLink.href);
  saveLink.removeAttribute("href");
  saveLink.hidden = true;
}
