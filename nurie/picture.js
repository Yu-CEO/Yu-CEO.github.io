// 写真を線画・色・塗る順番に変える（画像の下ごしらえ）。画面には出さず、計算だけをする
// 主な関数：prepare（全部をまとめて work を作る）／fitImage・lineArt・brighten・regions・schedule
// app.js の begin から prepare が使われる。WIDTH・COLOR_END・view・screen2d・aoiWords は app.js・aoi.js のものを使う（index.html で先に読み込む）

/* ---------- 画像の下ごしらえ ---------- */

// 写真を横720pxにそろえる（縦長すぎる・横長すぎる写真は中央を切り出す）
function fitImage(image) {
  const ratio = Math.min(16 / 9, Math.max(9 / 16, image.height / image.width));
  const w = WIDTH;
  const h = Math.round(WIDTH * ratio / 2) * 2;
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const scale = Math.max(w / image.width, h / image.height);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, w, h);
  pen.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
  return pen.getImageData(0, 0, w, h);
}

// まわりの平均をとってぼかす（横→縦）
function blur(values, w, h, radius) {
  const pass = (src, length, lines, step, lineStep) => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++) {
      const start = l * lineStep;
      const at = (i) => src[start + Math.min(length - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        out[start + i * step] = sum / (radius * 2 + 1);
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
    return out;
  };
  return pass(pass(values, w, h, 1, w), h, w, w, 1);
}

// 色の変わり目を線にする（白い紙に黒い線）
function lineArt(pixels, w, h) {
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) gray[i] = pixels[i * 4] * .3 + pixels[i * 4 + 1] * .59 + pixels[i * 4 + 2] * .11;
  const fine = blur(gray, w, h, 1);
  const wide = blur(gray, w, h, 4);
  const paper = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) {
    const dark = wide[i] - fine[i]; // 周りより暗い所ほど大きい
    paper[i] = 255 - Math.max(0, dark - 2.5) * 38;
  }
  return paper;
}

// 色を明るく、あざやかにする
function brighten(pixels) {
  const out = new Uint8ClampedArray(pixels);
  for (let i = 0; i < out.length; i += 4) {
    const mean = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    for (let c = 0; c < 3; c++) out[i + c] = (mean + (pixels[i + c] - mean) * 1.35) * 1.04 + 8;
  }
  return out;
}

/* ---------- 区画と塗る順番 ---------- */

// 近くて色が似ている点を同じ区画にまとめる
function regions(pixels, w, h, size = 36) {
  const cols = Math.ceil(w / size);
  const rows = Math.ceil(h / size);
  let seeds = [];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x = Math.min(w - 1, Math.floor((gx + Math.random()) * size));
      const y = Math.min(h - 1, Math.floor((gy + Math.random()) * size));
      const i = (y * w + x) * 4;
      seeds.push({ x, y, r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] });
    }
  }
  const label = new Int32Array(w * h);
  for (let round = 0; round < 3; round++) {
    const sums = seeds.map(() => ({ x: 0, y: 0, r: 0, g: 0, b: 0, n: 0 }));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const gx = Math.floor(x / size);
        const gy = Math.floor(y / size);
        let best = Infinity;
        for (let ny = Math.max(0, gy - 1); ny <= Math.min(rows - 1, gy + 1); ny++) {
          for (let nx = Math.max(0, gx - 1); nx <= Math.min(cols - 1, gx + 1); nx++) {
            const k = ny * cols + nx;
            const s = seeds[k];
            const far = (x - s.x) ** 2 + (y - s.y) ** 2
              + ((pixels[p * 4] - s.r) ** 2 + (pixels[p * 4 + 1] - s.g) ** 2 + (pixels[p * 4 + 2] - s.b) ** 2) * .6;
            if (far < best) { best = far; label[p] = k; }
          }
        }
        const t = sums[label[p]];
        t.x += x; t.y += y; t.r += pixels[p * 4]; t.g += pixels[p * 4 + 1]; t.b += pixels[p * 4 + 2]; t.n++;
      }
    }
    seeds = seeds.map((s, k) => {
      const t = sums[k];
      return t.n ? { x: t.x / t.n, y: t.y / t.n, r: t.r / t.n, g: t.g / t.n, b: t.b / t.n } : s;
    });
  }
  return { label, seeds };
}

// 各区画の「色が入る秒」：はじめは8つを1つずつ → 一気に広がる → 一番あざやかな所が最後
function schedule(seeds, w, h) {
  const vivid = (s) => Math.max(s.r, s.g, s.b) - Math.min(s.r, s.g, s.b);
  const order = seeds.map((_, k) => k).sort(() => Math.random() - .5);
  const stars = [...order].sort((a, b) => vivid(seeds[b]) - vivid(seeds[a]))
    .slice(0, Math.round(seeds.length * .08))
    .filter((k) => vivid(seeds[k]) > 60);
  const rest = order.filter((k) => !stars.includes(k));
  const first = rest.splice(0, 8);
  const from = { x: Math.random() * w, y: Math.random() * h };
  const distance = (k) => Math.hypot(seeds[k].x - from.x, seeds[k].y - from.y) + Math.random() * 160;
  const far = new Map(rest.map((k) => [k, distance(k)]));
  rest.sort((a, b) => far.get(a) - far.get(b));

  const time = new Float32Array(seeds.length);
  const pops = first.map((_, i) => .4 + i * .14);
  first.forEach((k, i) => { time[k] = pops[i]; });
  rest.forEach((k, i) => { time[k] = 1.6 + 2 * (i / rest.length) ** .6; });
  stars.sort((a, b) => seeds[b].y - seeds[a].y).forEach((k, i) => { time[k] = 3.7 + (COLOR_END - 3.8) * (i / stars.length); });
  return { time, pops };
}

function prepare(image) {
  const source = fitImage(image);
  const { width: w, height: h, data } = source;
  const line = lineArt(data, w, h);
  const color = brighten(data);
  const { label, seeds } = regions(data, w, h);
  const { time, pops } = schedule(seeds, w, h);
  const when = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) when[i] = time[label[i]];
  view.width = w;
  view.height = h;
  const words = aoiWords(); // 作った時間に合わせた一言
  return { w, h, line, color, when, pops, words, frame: screen2d.createImageData(w, h) };
}
