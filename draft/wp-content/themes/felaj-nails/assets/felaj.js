// Press effects on buttons: squash, ripple and a small burst of sparkles.
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.felaj-btn, .felaj-social a, .skt-header-book-btn a');
  if (!el) return;
  const r = el.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'felaj-ripple';
  dot.style.left = `${e.clientX - r.left}px`;
  dot.style.top = `${e.clientY - r.top}px`;
  el.appendChild(dot);
  setTimeout(() => dot.remove(), 700);
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('i');
    const angle = (i / 8) * Math.PI * 2;
    s.className = 'felaj-spark';
    s.style.left = `${e.clientX - 6}px`;
    s.style.top = `${e.clientY - 6}px`;
    s.style.setProperty('--x', `${Math.cos(angle) * 44}px`);
    s.style.setProperty('--y', `${Math.sin(angle) * 44}px`);
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 750);
  }
});

// Keep the copyright year current on the published (static) copy.
document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

// Gallery: tap a photo to see it full screen; arrows, swipe and keyboard move between photos.
const shots = [...document.querySelectorAll('.felaj-gallery a')];
if (shots.length && typeof HTMLDialogElement === 'function') {
  const box = document.createElement('dialog');
  box.className = 'felaj-viewer';
  box.setAttribute('aria-label', 'Photo viewer');
  box.innerHTML = '<button type="button" class="felaj-v-close" aria-label="Close">&times;</button>'
    + '<button type="button" class="felaj-v-prev" aria-label="Previous photo">&#8249;</button>'
    + '<figure><img alt=""><figcaption aria-live="polite"></figcaption></figure>'
    + '<button type="button" class="felaj-v-next" aria-label="Next photo">&#8250;</button>';
  document.body.appendChild(box);
  const big = box.querySelector('img');
  const count = box.querySelector('figcaption');
  let at = 0;
  const show = (i) => {
    at = (i + shots.length) % shots.length;
    big.src = shots[at].href;
    big.alt = shots[at].querySelector('img').alt;
    count.textContent = `${at + 1} of ${shots.length}`;
    big.classList.remove('is-new');
    void big.offsetWidth;
    big.classList.add('is-new');
  };
  shots.forEach((a, i) => {
    a.setAttribute('aria-label', `Enlarge photo: ${a.querySelector('img').alt}`);
    a.addEventListener('click', (e) => { e.preventDefault(); show(i); box.showModal(); });
  });
  box.querySelector('.felaj-v-close').addEventListener('click', () => box.close());
  box.querySelector('.felaj-v-prev').addEventListener('click', () => show(at - 1));
  box.querySelector('.felaj-v-next').addEventListener('click', () => show(at + 1));
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  let from = null;
  big.addEventListener('pointerdown', (e) => { from = e.clientX; });
  big.addEventListener('pointerup', (e) => {
    if (from === null) return;
    const moved = e.clientX - from;
    from = null;
    if (Math.abs(moved) > 50) show(at + (moved < 0 ? 1 : -1));
  });
  big.addEventListener('dragstart', (e) => e.preventDefault());
  big.style.touchAction = 'pan-y';
}

// Step-by-step booking. Nothing is stored: the answers go into a WhatsApp message the client sends.
const booking = document.getElementById('felaj-booking');
if (booking) {
  const steps = [...booking.querySelectorAll('.felaj-step')];
  const marks = [...document.querySelectorAll('.felaj-steps li')];
  const back = booking.querySelector('[data-back]');
  const next = booking.querySelector('[data-next]');
  const confirmLink = booking.querySelector('[data-confirm]');
  const error = booking.querySelector('.felaj-error');
  const slots = booking.querySelector('.felaj-slots');
  const hint = booking.querySelector('.felaj-slot-hint');
  const open = JSON.parse(booking.dataset.open);
  const field = booking.elements;
  let at = 0;
  let sent = false;
  const totalLine = booking.querySelector('.felaj-total');

  // A service tapped on the price list arrives already ticked.
  const wanted = location.hash.startsWith('#pick-') ? location.hash.slice(6) : '';
  booking.querySelectorAll('input[name="service"]').forEach((i) => { if (i.dataset.slug === wanted) i.checked = true; });

  // The salon's clock, wherever the visitor happens to be.
  const nairobi = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
  };
  field.date.min = nairobi().date;

  const asDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const longDate = (iso) => asDate(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const clock = (m) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;

  // Every half hour from opening until one hour before closing; times already gone today are left out.
  const timesFor = (iso) => {
    const now = nairobi();
    if (!iso || iso < now.date) return [];
    const [from, to] = open[asDate(iso).getDay()];
    const list = [];
    for (let m = from; m <= to - 60; m += 30) if (iso > now.date || m > now.minutes) list.push(m);
    return list;
  };
  const chosenTime = () => slots.querySelector('input:checked')?.value;
  const drawTimes = () => {
    const keep = chosenTime();
    const times = timesFor(field.date.value);
    slots.replaceChildren(...times.map((m) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      const text = document.createElement('span');
      input.type = 'radio';
      input.name = 'time';
      input.value = m;
      input.checked = String(m) === keep;
      text.textContent = clock(m);
      label.append(input, text);
      return label;
    }));
    if (!field.date.value) hint.textContent = 'Choose a date to see the times.';
    else if (times.length) hint.textContent = '';
    else hint.textContent = field.date.value < nairobi().date ? 'That date has passed.' : 'No more times today. Please pick another day.';
  };

  const picked = () => [...booking.querySelectorAll('input[name="service"]:checked')];
  const money = (n) => `KES ${n.toLocaleString('en-US')}`;
  const total = () => money(picked().reduce((sum, i) => sum + Number(i.dataset.price), 0));
  const services = () => picked().map((i) => `${i.value}: ${money(Number(i.dataset.price))}`);
  const phoneOk = (v) => /^(0[17]\d{8}|254[17]\d{8}|\+[1-9]\d{8,14})$/.test(v.replace(/[\s()-]/g, ''));
  const problem = (step) => {
    if (step === 0 && !services().length) return 'Please choose at least one service.';
    if (step === 1 && !field.date.value) return 'Please choose a date.';
    if (step === 1 && !timesFor(field.date.value).includes(Number(chosenTime()))) return 'Please choose a time.';
    if (step === 2 && field.client.value.trim().length < 2) return 'Please enter your name.';
    if (step === 2 && !phoneOk(field.phone.value)) return 'Please enter a valid phone number, for example 0712 345 678.';
    return '';
  };
  // The furthest step the answers so far allow, up to the one wanted.
  const reach = (wanted) => { let s = 0; while (s < wanted && !problem(s)) s += 1; return s; };

  const answers = () => ({
    client: field.client.value.trim(),
    phone: field.phone.value.trim(),
    service: services().join('\n'),
    total: total(),
    date: longDate(field.date.value),
    time: clock(Number(chosenTime())),
  });

  const show = (step, record = true) => {
    at = step;
    steps.forEach((s, i) => { s.hidden = i !== step; });
    marks.forEach((li, i) => {
      li.classList.toggle('is-done', i < step);
      if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    back.hidden = step === 0 || step === 4;
    next.hidden = step >= 3;
    confirmLink.hidden = step !== 3;
    totalLine.hidden = step !== 0;
    error.textContent = '';
    if (step === 1) drawTimes();
    if (step === 3) {
      const a = answers();
      booking.querySelectorAll('[data-show]').forEach((dd) => { dd.textContent = a[dd.dataset.show]; });
      const message = ['Hello Felaj Nails & Spa, I would like to book an appointment.', '',
        `Name: ${a.client}`, `Phone: ${a.phone}`, 'Services:', ...services().map((s) => `- ${s}`), `Total: ${a.total}`, `Date: ${a.date}`, `Time: ${a.time}`].join('\n');
      booking.querySelectorAll('[data-wa]').forEach((link) => { link.href = `https://wa.me/${booking.dataset.whatsapp}?text=${encodeURIComponent(message)}`; });
    }
    if (record) history.pushState({ step }, '');
    steps[step].querySelector('h2').focus({ preventScroll: true });
    document.querySelector('.felaj-steps').scrollIntoView({ block: 'start' });
  };

  booking.addEventListener('submit', (e) => {
    e.preventDefault();
    const why = problem(at);
    if (why) { error.textContent = why; return; }
    if (at < 3) show(at + 1);
  });
  back.addEventListener('click', () => history.back());
  booking.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => show(Number(b.dataset.go))));
  field.date.addEventListener('input', drawTimes);
  const addUp = () => { booking.querySelector('[data-total]').textContent = total(); };
  booking.addEventListener('input', () => { error.textContent = ''; addUp(); });
  addUp();

  // A real link, so phones and browsers open WhatsApp without blocking it.
  confirmLink.addEventListener('click', (e) => {
    if (reach(3) < 3) { e.preventDefault(); show(reach(3)); error.textContent = problem(at); return; }
    if (!field.agree.checked) { e.preventDefault(); error.textContent = 'Please tick the box to agree before confirming.'; return; }
    sent = true;
    setTimeout(() => show(4), 0);
  });

  // The phone's Back button goes back one step, not off the page.
  history.replaceState({ step: 0 }, '');
  addEventListener('popstate', (e) => show(reach(Math.min(e.state?.step ?? 0, sent ? 4 : 3)), false));
}

// Movement: left out for visitors who ask their device to reduce motion.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Content rises into view when you arrive on a page and as you scroll down it.
if (!calm && 'IntersectionObserver' in window) {
  const parts = '.felaj-banner-icon, .felaj-hero .felaj-split > div > *, .felaj-logo-big, main section > .felaj-kicker, main section > h2, main section > p, '
    + '.felaj-split > div > *, .felaj-actions > *, .felaj-card, .felaj-menu-group, .felaj-menu-group li, .felaj-gallery figure.wp-block-image, .felaj-map, '
    + '.felaj-social li, .felaj-steps li, .felaj-panel, .felaj-group, .felaj-text > *, .felaj-foot-grid > *, .felaj-legal-bar p, .felaj-legal-bar a';
  const watcher = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--i', Math.min(i, 9));
      e.target.classList.add('rv-in');
      watcher.unobserve(e.target);
    });
  });
  document.querySelectorAll(parts).forEach((el) => {
    // Inside the booking form only the panel and whole service groups move, not every row.
    if (el.closest('#felaj-booking') && !el.matches('.felaj-panel, .felaj-group')) return;
    el.classList.add('rv');
    watcher.observe(el);
  });
}

// A thin line at the top that fills as you scroll.
const line = document.createElement('div');
line.className = 'felaj-progress';
line.setAttribute('aria-hidden', 'true');
document.body.appendChild(line);
const track = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  line.style.scale = `${max > 0 ? Math.min(scrollY / max, 1) : 0} 1`;
};
addEventListener('scroll', track, { passive: true });
track();

// Little stars drifting behind the page titles and the top of the home page.
if (!calm) {
  document.querySelectorAll('.felaj-banner, .felaj-hero').forEach((box) => {
    for (let i = 0; i < 12; i++) {
      const star = document.createElement('i');
      star.className = 'felaj-twinkle';
      star.setAttribute('aria-hidden', 'true');
      // Down the two sides only, so no star sits behind the words.
      star.style.left = `${i % 2 ? 2 + ((i * 3) % 14) : 82 + ((i * 5) % 14)}%`;
      star.style.top = `${((i * 37) % 80) + 6}%`;
      star.style.width = star.style.height = `${8 + (i % 3) * 4}px`;
      star.style.animationDelay = `${-(i % 5) * 0.8}s`;
      box.appendChild(star);
    }
  });
}

// Home slideshow: photos fade into one another and the welcome line changes with each one.
const gallerySlides = document.querySelector('.felaj-show');
if (gallerySlides) {
  const frames = [...gallerySlides.querySelectorAll('.felaj-frame')];
  const lines = [...document.querySelectorAll('.felaj-word')];
  const dots = [...gallerySlides.querySelectorAll('.felaj-dot')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 0;
  let timer = null;
  let held = false;
  const go = (n) => {
    at = (n + frames.length) % frames.length;
    [frames, lines, dots].forEach((list) => list.forEach((el, i) => el.classList.toggle('is-on', i === at)));
    lines.forEach((el, i) => el.setAttribute('aria-hidden', i === at ? 'false' : 'true'));
  };
  const stop = () => clearInterval(timer);
  const play = () => {
    stop();
    if (!still && !held && !document.hidden) timer = setInterval(() => go(at + 1), 4500);
  };
  dots.forEach((dot, i) => dot.addEventListener('click', () => { go(i); play(); }));
  // A mouse resting on the photo holds it; a finger swipes through.
  gallerySlides.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { held = true; stop(); } });
  gallerySlides.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { held = false; play(); } });
  let from = null;
  gallerySlides.addEventListener('pointerdown', (e) => { from = e.clientX; });
  gallerySlides.addEventListener('pointerup', (e) => {
    if (from === null) return;
    const moved = e.clientX - from;
    from = null;
    if (Math.abs(moved) > 40) { go(at + (moved < 0 ? 1 : -1)); play(); }
  });
  gallerySlides.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', play);
  play();
}
