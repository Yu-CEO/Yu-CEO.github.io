// 期限のある話：期限の日を過ぎていたら「終わっています」を出す（日本の日付で比べる）
for (const p of document.querySelectorAll('[data-end]')) p.hidden = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }) <= p.dataset.end;
