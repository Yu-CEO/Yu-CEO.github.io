// 録画と保存リンク：画面と音をまとめて録画し、できた動画を保存ボタンに結びつける
// 主な関数：startRecorder（録画開始）／offerDownload（保存リンクを新しい動画に）／discardSavedVideo（古い動画を捨てる）
// app.js の play・showStage から使われる。view・saveLink は app.js のものを使う

// 画面と音をまとめて録画する。対応していない端末では null
function startRecorder(sound) {
  if (!window.MediaRecorder || !view.captureStream) return null;
  const type = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) return null;
  const stream = new MediaStream([...view.captureStream(30).getTracks(), ...sound.stream.getTracks()]);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = () => offerDownload(new Blob(chunks, { type }));
  recorder.start();
  return recorder;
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
