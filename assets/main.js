// Light follows the pointer across glass.
document.addEventListener('pointermove', (e) => {
  const el = e.target.closest('.glass');
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - r.left}px`);
  el.style.setProperty('--my', `${e.clientY - r.top}px`);
});

// Press: squash and ripple, on touch and mouse.
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.press');
  if (!el) return;
  el.classList.add('pressed');
  if (el.matches('.btn, .card')) {
    const r = el.getBoundingClientRect();
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.left = `${e.clientX - r.left}px`;
    dot.style.top = `${e.clientY - r.top}px`;
    el.appendChild(dot);
    setTimeout(() => dot.remove(), 700);
  }
});
for (const type of ['pointerup', 'pointercancel']) {
  document.addEventListener(type, () => document.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed')));
}

// Fade cards in as they scroll into view.
const items = document.querySelectorAll('.reveal');
const show = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (!entry.isIntersecting) return;
    setTimeout(() => entry.target.classList.add('in'), i * 90);
    show.unobserve(entry.target);
  });
});
items.forEach((el) => show.observe(el));

// Headline words rise one by one.
document.querySelectorAll('main h1').forEach((h) => {
  const words = h.textContent.trim().split(/\s+/);
  h.textContent = '';
  words.forEach((word, i) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.style.setProperty('--i', i);
    span.textContent = word;
    h.append(span, ' ');
  });
});

// Scroll progress line.
const bar = document.createElement('div');
bar.className = 'progress';
document.body.appendChild(bar);
addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.setProperty('--p', max > 0 ? scrollY / max : 0);
}, { passive: true });

// Little burst of sparkles on every press.
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.press')) return;
  for (let i = 0; i < 7; i++) {
    const s = document.createElement('i');
    const angle = (i / 7) * Math.PI * 2;
    s.className = 'spark';
    s.style.left = `${e.clientX - 7}px`;
    s.style.top = `${e.clientY - 7}px`;
    s.style.setProperty('--x', `${Math.cos(angle) * 46}px`);
    s.style.setProperty('--y', `${Math.sin(angle) * 46}px`);
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 800);
  }
});

// Booking form: builds the WhatsApp message. Nothing is stored on the site.
const form = document.getElementById('booking');
if (form) {
  const boxes = [...form.querySelectorAll('input[name="service"]')];
  const total = document.getElementById('total');
  const error = document.getElementById('form-error');
  const pad = (n) => String(n).padStart(2, '0');
  const now = new Date();
  form.date.min = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const update = () => {
    const sum = boxes.filter((b) => b.checked).reduce((a, b) => a + Number(b.dataset.price), 0);
    total.textContent = `KES ${sum.toLocaleString('en-KE')}`;
    error.textContent = '';
  };
  const wanted = new URLSearchParams(location.search).get('service');
  boxes.forEach((b) => { if (b.value === wanted) b.checked = true; });
  form.addEventListener('change', update);
  update();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const chosen = boxes.filter((b) => b.checked);
    if (!chosen.length) { error.textContent = 'Please choose at least one service.'; return; }
    const hour = Number(form.time.selectedOptions[0].dataset.hour);
    const [y, m, d] = form.date.value.split('-').map(Number);
    if (new Date(y, m - 1, d, hour) <= new Date()) { error.textContent = 'That time has passed. Please pick a later one.'; return; }
    const message = [
      'Hi, I would like to book an appointment.',
      `Name: ${form.client.value.trim()}`,
      `Services: ${chosen.map((b) => b.dataset.name).join(', ')}`,
      `Total: ${total.textContent}`,
      `Preferred date: ${form.date.value}`,
      `Preferred time: ${form.time.value}`,
    ].join('\n');
    form.dataset.url = `https://wa.me/${form.dataset.wa}?text=${encodeURIComponent(message)}`;
    window.open(form.dataset.url, '_blank', 'noopener');
  });
}