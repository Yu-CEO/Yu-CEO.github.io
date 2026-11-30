// 「← ホームへ」ボタン：録画中だけ「動画が消えます」と確かめる（ふだんはそのままホームを開く）
// 主な関数：needsLeaveConfirm（確認が要るか）／askLeave・closeLeaveConfirm（確認の表示）
// index.html の #home・#confirm・#leave・#stay を使う。app.js の isRecording（いま録画中か）を見る。ブラウザでは globals として、テストでは require で読み込む

/**
 * ホームへ戻る前に確認が要るかを返す。録画中は戻ると作った動画が消えるため
 * @param {boolean} isPlaying いま再生中か
 * @param {boolean} hasRecorder 録画できている端末か（未対応の端末は消える動画がないので確認しない）
 * @returns {boolean} 確認が要るなら true
 */
function needsLeaveConfirm(isPlaying, hasRecorder) {
  return Boolean(isPlaying && hasRecorder);
}

// ブラウザのときだけボタンに動きをつける（テストは Node で動かすので document が無い）
if (typeof document !== "undefined") {
  const homeLink = document.getElementById("home");
  const confirmBox = document.getElementById("confirm");

  // 録画中に戻ると作った動画が消えるので、そのときだけ確かめるための関数（下の click で使う）
  // 確認の箱を出す。「このまま作る」に最初から合わせておく（うっかり戻らないため）。返すものなし
  function askLeave() {
    confirmBox.hidden = false;
    document.getElementById("stay").focus();
  }

  // 確認の箱を閉じる。返すものなし
  function closeLeaveConfirm() {
    confirmBox.hidden = true;
    homeLink.focus();
  }

  homeLink.addEventListener("click", (event) => {
    if (!needsLeaveConfirm(playing, isRecording)) return; // ふつうのリンクとしてホームを開く
    event.preventDefault();
    askLeave();
  });
  document.getElementById("stay").addEventListener("click", closeLeaveConfirm);
  document.getElementById("leave").addEventListener("click", () => { location.href = homeLink.href; });
}

if (typeof module !== "undefined") {
  module.exports = { needsLeaveConfirm };
}
