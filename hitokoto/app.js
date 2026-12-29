// 1本見終わったら次の動画へ。同時に鳴らさない
const vids = [...document.querySelectorAll('video')];
vids.forEach((v, i) => {
  v.addEventListener('ended', () => { const n = vids[i + 1]; if (n) { n.scrollIntoView({ block: 'center' }); n.play().catch(() => {}); } });
  v.addEventListener('play', () => vids.forEach(o => o !== v && o.pause()));
});
// 「毎朝ほしい」：押した数だけを数える（公開サイトで開いたときだけ送る。名前などは送らない）
const want = document.getElementById('want');
let done = false;
try { done = localStorage.getItem('hitokoto-want') === '1'; } catch {}
const thank = () => { want.disabled = true; want.textContent = 'ほしい ✓'; document.getElementById('thanks').textContent = 'ありがとうございます。'; };
if (done) thank();
want.addEventListener('click', () => {
  if (location.hostname === 'yu-ceo.github.io') new Image().src = 'https://yuceo.goatcounter.com/count?p=hitokoto-want&e=true&rnd=' + Math.random().toString(36).slice(2);
  try { localStorage.setItem('hitokoto-want', '1'); } catch {}
  thank();
});

// 「興味ある」で選んだ話を、下の大きなボタンでまとめて X へ（一覧のページだけ）
const bar = document.getElementById('bar'), loves = [...document.querySelectorAll('.love')];
loves.forEach(b => b.addEventListener('click', () => {
  const on = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', on); b.textContent = on ? '興味ある ✓' : '興味ある';
  const chosen = loves.filter(x => x.getAttribute('aria-pressed') === 'true'), link = document.getElementById('allx');
  bar.hidden = !chosen.length;
  if (!chosen.length) return;
  const text = chosen.length === 1 ? chosen[0].dataset.one : ['人に言える一言', ...chosen.map(x => x.dataset.line), 'https://yu-ceo.github.io/hitokoto/'].join('\n');
  link.href = 'https://x.com/intent/post?text=' + encodeURIComponent(text);
  link.textContent = chosen.length > 1 ? `${chosen.length}つまとめてXに投稿` : 'Xに投稿';
}));
