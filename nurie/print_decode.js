// 写真ファイルを読む（ブラウザの機能を使うので、画面のある環境でだけ動く）
// 主な関数：readPhotoSize（大きさだけ調べる。読めない写真ならエラー）／decodePhotoPixels（指定の大きさの画素にする）
// 写真は端末の外へ送らない。canvas に描き直すので、撮影場所などの情報（EXIF）は残らない
// print_book.js から使われる

/**
 * 写真の大きさ（px）を調べる。読めない・画像でないファイルなら、エラーを投げる
 * @param {File} file 選んだファイル
 * @returns {Promise<{width:number, height:number}>} 例：{ width: 4032, height: 3024 }
 */
async function readPhotoSize(file) {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  if (!(size.width > 0 && size.height > 0)) throw new Error("empty image");
  return size;
}

/**
 * 写真を width×height に縮めて、画素（RGBA）を取り出す。透明な所は白にする（線画の背景を白くするため）
 * @param {File} file 選んだファイル
 * @param {number} width 取り出す幅（px）
 * @param {number} height 取り出す高さ（px）
 * @returns {Promise<{rgba:Uint8ClampedArray, width:number, height:number}>}
 */
async function decodePhotoPixels(file, width, height) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, width, height);
  pen.imageSmoothingQuality = "high";
  pen.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const data = pen.getImageData(0, 0, width, height).data;
  canvas.width = 0; // 大きな絵のメモリを早めに手放す（スマホで10枚作っても落ちないため）
  return { rgba: data, width, height };
}
