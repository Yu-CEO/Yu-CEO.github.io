// 「人に言える一言」：1画面に1話。上の見出しか横スワイプで替える（CEO用ページと同じ動き）
const $ = s => document.querySelector(s), main = $('#main'), play = $('#play'), love = $('#love'), more = $('#more'), want = $('#want');
const cards = [...main.children], tabs = [...$('#nav').children], SHOP = cards.length - 2, T = cards.slice(0, SHOP), LAST = cards.length - 1, buy = $('#buy'), item = cards[SHOP].dataset, HOME = 'https://yu-ceo.pages.dev/hitokoto/';
let now = 0, liked = [];
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
try { liked = JSON.parse(read('hitokoto-like')) || []; } catch {}
const xUrl = t => 'https://x.com/intent/post?text=' + encodeURIComponent(t);

const paint = () => {
  const t = T[now], on = !!t && liked.includes(t.id), mine = T.filter(x => liked.includes(x.id));
  document.body.style.setProperty('--c', cards[now].dataset.color);
  tabs.forEach((b, i) => { b.setAttribute('aria-current', i === now); b.classList.toggle('on', !!T[i] && liked.includes(T[i].id));
    if (i < now) b.style.setProperty('--p', 1); else if (i > now || !v.isConnected) b.style.setProperty('--p', i === now && !t ? 1 : 0); });
  love.setAttribute('aria-pressed', on); love.textContent = on ? '興味ある ✓' : '興味ある';
  const ad = now === SHOP; love.disabled = !t; more.disabled = now === LAST; want.hidden = now !== LAST; play.hidden = ad; buy.hidden = !ad;
  $('#item').hidden = !t; if (t) { $('#iline').textContent = t.dataset.iline; $('#iname').textContent = t.dataset.iname; $('#item a').href = t.dataset.iurl; }
  play.textContent = v.isConnected ? '一言に戻る' : t ? '▶ 見る' : '▶ 最初から';
  const list = $('#list');
  list.innerHTML = `<h2>${mine.length ? 'きょう話す一言' : 'まだ選んでいません'}</h2><p>${mine.length ? '会う前に、ここだけ見れば大丈夫です。' : '話してみたい一言を押すと、その話へ移ります。'}</p>`;
  (mine.length ? mine : T).forEach(m => { const b = document.createElement('button'), s = document.createElement('small'); b.className = 'line'; b.dataset.id = m.id; s.textContent = m.dataset.name;
    b.append(s, ...[...m.querySelectorAll('.say span')].map(x => x.cloneNode(true))); list.append(b); });
  if (mine.length) { const a = document.createElement('a'); a.id = 'allx'; a.target = '_blank'; a.rel = 'noopener';
    a.href = xUrl(mine.length === 1 ? mine[0].dataset.one : ['人に言える一言', ...mine.map(m => m.dataset.line), HOME].join('\n'));
    a.textContent = mine.length > 1 ? `${mine.length}つまとめてXに投稿` : 'Xに投稿'; list.append(a); }
  fit();
};
// 「話す」は何個選んでもスクロールなしで収まる大きさに縮める
const fit = () => { const t = $('#take'), l = $('#list'); for (const tight of [false, true]) { t.classList.toggle('tight', tight);
  for (let f = 22; f >= (tight ? 13 : 15); f--) { l.style.setProperty('--f', f + 'px'); l.style.setProperty('--g', Math.max(2, (f - 14) * 1.2 + 2) + 'px'); if (l.scrollHeight <= l.clientHeight) return; } } };

// 動画は1つだけ使い回す（iPhone でも次の話へ続けて鳴らせるように）。次の話は先に読み込んでおく
const v = document.createElement('video'), hint = document.createElement('div');
hint.id = 'hint'; hint.textContent = '▶'; hint.hidden = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
const ready = {}, load = i => { const id = T[i]?.id; if (id && !ready[id]) ready[id] = fetch(id + '.mp4').then(r => r.ok ? r.blob() : Promise.reject()).then(b => ready[id] = URL.createObjectURL(b)).catch(() => { delete ready[id]; }); };
const stop = () => { v.pause(); v.remove(); hint.remove(); paint(); };
const go = () => v.play().catch(() => { if (v.isConnected) hint.hidden = false; });
const start = i => { const id = T[i].id, u = ready[id]; v.src = typeof u === 'string' ? u : id + '.mp4'; v.setAttribute('aria-label', T[i].dataset.name + 'の動画'); cards[i].append(v, hint); hint.hidden = true; go(); paint(); load(i + 1); };
let seen = false;
const arrive = i => { if (i === now) return; if (i === SHOP && !seen) { seen = true; count('pr-seen-' + item.item); } const playing = v.isConnected; now = i; if (playing && T[i]) start(i); else if (playing) stop(); else paint(); };
const show = (i, smooth = true) => { i = Math.max(0, Math.min(LAST, i)); main.scrollTo({ left: cards[i].offsetLeft - main.offsetLeft, behavior: smooth ? 'auto' : 'instant' }); arrive(i); };
play.onclick = () => { if (v.isConnected) stop(); else if (T[now]) start(now); else { show(0); start(0); } };
v.onclick = () => { if (v.paused) { hint.hidden = true; go(); } else { v.pause(); hint.hidden = false; } };
v.ontimeupdate = () => { if (v.isConnected && v.duration) tabs[now].style.setProperty('--p', v.currentTime / v.duration); };
v.onended = () => show(now + 1);

love.onclick = () => { const id = T[now].id; liked = liked.includes(id) ? liked.filter(x => x !== id) : [...liked, id]; write('hitokoto-like', JSON.stringify(liked)); paint(); };
$('#nav').onclick = e => { const i = tabs.indexOf(e.target.closest('button')); if (i >= 0) show(i); };
$('#list').onclick = e => { const b = e.target.closest('.line'); if (b) show(T.findIndex(t => t.id === b.dataset.id)); };
let wait; main.addEventListener('scroll', () => { clearTimeout(wait); wait = setTimeout(() => arrive(Math.round(main.scrollLeft / main.clientWidth)), 120); });
addEventListener('resize', () => { fit(); show(now, false); });
addEventListener('keydown', e => { if ($('#sheet').open) return; if (e.key === 'ArrowRight') show(now + 1); if (e.key === 'ArrowLeft') show(now - 1); });

// 下から出る紙：「くわしく」と「このページについて」。見ているあいだ動画は待ち、とじると続きから
let resume = false;
const open = (title, from) => { resume = v.isConnected && !v.paused; v.pause(); $('#st').textContent = title; $('#body').replaceChildren(...[...from.children].map(x => x.cloneNode(true))); $('#sheet').showModal(); $('#sheet').scrollTop = 0; };
more.onclick = () => open(cards[now].dataset.name, cards[now].querySelector('.detail'));
$('#info').onclick = () => open('このページについて', $('#about'));
$('#sheet').onclose = () => { if (resume) go(); };
$('#close').onclick = () => $('#sheet').close();
$('#sheet').onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };

// 公開サイトで押したときだけ数を送る（名前は送らない）
const count = p => { if (location.hostname === 'yu-ceo.pages.dev' && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl) new Image().src = 'https://yuceo.goatcounter.com/count?p=' + p + '&e=true&rnd=' + Math.random().toString(36).slice(2); };
// 商品の一言：見られた数（1回だけ）と、Amazon へ移った数
buy.href = item.buy; buy.onclick = () => count('pr-hitokoto-' + item.item);
// 話ごとの紹介リンク：Amazon へ移った数
$('#item a').onclick = () => count('pr-video-' + T[now].id);
// 「また見たい」
const thank = () => { want.disabled = true; want.textContent = 'ありがとう ✓'; };
if (read('hitokoto-want') === '1') thank();
want.onclick = () => { count('hitokoto-want'); write('hitokoto-want', '1'); thank(); };

// X のリンクから来た人はその話から。前に選んだ人が一覧を開いたら「話す」から
paint();
document.fonts?.ready.then(fit);
const first = T.findIndex(t => t.id === document.body.dataset.start);
if (first > 0) show(first, false); else if (first < 0 && liked.length) show(LAST, false);
