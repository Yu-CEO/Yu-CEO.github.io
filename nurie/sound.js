// 音：塗るときのオルゴール風の合成音と、アオイの声を鳴らす
// 主な関数：playSound（合成音）／aoiVoice（声の用意）／speak（吹き出しの後に読み上げ）
// app.js の play から使われる。audio・work・AOI_AT・COLOR_END・AOI_VOICES は app.js・aoi_voice.js のものを使う

// 色が入るたびに音階が上がるオルゴール風の合成音
function playSound(outputs) {
  const start = audio.currentTime;
  const scale = [261.6, 293.7, 329.6, 392.0, 440.0];
  const pitch = (n) => scale[n % 5] * 2 ** Math.floor(n / 5);
  const note = (at, freq, length, volume) => {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = freq;
    gain.gain.setValueAtTime(0, start + at);
    gain.gain.linearRampToValueAtTime(volume, start + at + .01);
    gain.gain.exponentialRampToValueAtTime(.001, start + at + length);
    tone.connect(gain);
    outputs.forEach((o) => gain.connect(o));
    tone.start(start + at);
    tone.stop(start + at + length);
  };
  work.pops.forEach((at, n) => note(at, pitch(n), .9, .22));
  for (let n = 0; n < 22; n++) note(2.7 + n * .14, pitch(5 + n % 10), .4, .1);
  note(AOI_AT, 880, .5, .16); // 吹き出しが出る「ぽん」
  [523.3, 659.3, 784.0, 1046.5].forEach((f, k) => note(COLOR_END + .1 * k, f, 2.4, .15));
}

// アオイの声（埋め込んだ文字データ）を、鳴らせる形にする
async function aoiVoice(words) {
  const data = AOI_VOICES[words.join("")];
  if (!data) return null;
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return audio.decodeAudioData(bytes.buffer).catch(() => null);
}

// 吹き出しが出た少し後に読み上げる
function speak(voice, outputs) {
  if (!voice) return;
  const source = audio.createBufferSource();
  source.buffer = voice;
  outputs.forEach((o) => source.connect(o));
  source.start(audio.currentTime + AOI_AT + .3);
}
