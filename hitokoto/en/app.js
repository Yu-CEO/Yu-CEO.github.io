const b = document.querySelector('#play'), a = new Audio(b.dataset.src);
const say = t => { b.textContent = t; };
b.onclick = () => { a.currentTime = 0; a.play().then(() => say('Playing')).catch(() => say('Sound is not available')); };
a.onended = () => say('Hear it again');
