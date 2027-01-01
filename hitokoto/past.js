// 期限のある話：期限の日を過ぎていたら「終わっています」を出す（日本の日付で比べる）
for (const p of document.querySelectorAll('[data-end]')) p.hidden = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }) <= p.dataset.end;
// 紹介リンク：Amazon へ移った数（公開サイトだけ・名前は送らない）
for (const a of document.querySelectorAll('[data-item]')) a.onclick = () => { if (location.hostname === 'yu-ceo.pages.dev' && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl) new Image().src = 'https://yuceo.goatcounter.com/count?p=pr-video-' + a.dataset.item + '&e=true&rnd=' + Math.random().toString(36).slice(2); };
