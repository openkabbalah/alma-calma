/* Alma Calma — efectos de experiencia
   sonido por sección · día/noche · lluvia de isologos · luciérnagas · polvo de luz ·
   ondas en el agua · respirá · cielo AstroBeer */
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const touch = matchMedia('(hover:none)').matches;
const small = matchMedia('(max-width:760px)').matches;
const DPR = Math.min(2, window.devicePixelRatio || 1);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/* visibilidad para pausar lo que no se ve */
const vis = new WeakMap();
const io = new IntersectionObserver(es => es.forEach(e => vis.set(e.target, e.isIntersecting)), { rootMargin: '120px' });
const watch = el => { vis.set(el, false); io.observe(el); };
const loops = [];
let hidden = false;
const safe = (name, fn) => { try { fn(); } catch (e) { console.warn('[Alma Calma] efecto desactivado:', name, e); } };
document.addEventListener('visibilitychange', () => { hidden = document.hidden; });
function tick(t) { if (!hidden) for (let i = 0; i < loops.length; i++) { try { loops[i](t); } catch (e) { console.warn(e); loops.splice(i--, 1); } } requestAnimationFrame(tick); }

function makeCanvas(host, cls, stable) {
  const c = document.createElement('canvas'); c.className = cls; host.appendChild(c);
  const x = c.getContext('2d'); const st = { c, x, W: 0, H: 0 };
  const fit = () => {
    const w = host.clientWidth, hh = stable ? Math.max(host.clientHeight, window.screen ? screen.height : 0) : host.clientHeight;
    if (stable && w === st.W && hh <= st.H) return; // ignorar cambios de alto por la barra del navegador
    st.W = w; st.H = Math.max(hh, stable ? st.H : 0); c.width = st.W * DPR; c.height = st.H * DPR; x.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (stable) c.style.height = st.H + 'px';
  };
  fit(); new ResizeObserver(fit).observe(host); return st;
}
function glowSprite(r, g, b, size = 48) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, `rgba(255,255,240,1)`); gr.addColorStop(.18, `rgba(${r},${g},${b},.9)`); gr.addColorStop(.5, `rgba(${r},${g},${b},.22)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, size, size); return c;
}

/* ================= DÍA / NOCHE (hora real de Agua de Oro) ================= */
const TZ = 'America/Argentina/Cordoba';
const hr = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date());
let night = hr >= 20 || hr < 7;
if (location.hash === '#noche') night = true;
if (location.hash === '#dia') night = false;
document.body.classList.toggle('night', night);
const greet = $('#greet');
if (greet) {
  const hhmm = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  greet.textContent = `${night ? 'Buenas noches' : hr < 13 ? 'Buenos días' : 'Buenas tardes'} desde Agua de Oro · ${hhmm} h`;
}
if (night) {
  const v = $('#heroVid'); if (v) { v.pause(); v.removeAttribute('autoplay'); v.preload = 'none'; v.style.display = 'none'; }
  const im = $('#heroNight'); if (im) im.hidden = false;
  const h = $('#hero .hstick'); if (h) h.dataset.ff = '46';
}

/* ================= SONIDO POR SECCIÓN ================= */
const SCENES = {
  inicio:       { m: 'inicio',       a: night ? ['crickets', 'wind'] : ['wind', 'birds'] },
  destino:      { m: 'inicio',       a: ['river'] },
  alojamiento:  { m: 'alojamiento',  a: night ? ['crickets'] : ['birds'] },
  gastronomia:  { m: 'gastronomia',  a: ['fire'] },
  pileta:       { m: 'pileta',       a: ['water'] },
  bienestar:    { m: 'bienestar',    a: ['bowls'] },
  experiencias: { m: 'experiencias', a: ['crickets'] },
  cierre:       { m: 'cierre',       a: ['crickets'] },
};
const AMBV = { wind: .22, birds: .5, river: .32, fire: .38, water: .45, bowls: .5, crickets: .32 };

const AU = (() => {
  const btn = $('#sound'); if (btn) btn.hidden = false;
  let ctx = null, master = null, on = false, wanted = true, started = false, cur = null, ducked = false;
  const tracks = {}, gens = {};
  let white = null, brown = null;

  function noiseBufs() {
    const n = ctx.sampleRate * 4;
    white = ctx.createBuffer(1, n, ctx.sampleRate); const w = white.getChannelData(0);
    brown = ctx.createBuffer(1, n, ctx.sampleRate); const b = brown.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; w[i] = r; last = (last + .02 * r) / 1.02; b[i] = last * 3.5; }
  }
  const loopSrc = buf => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 3); return s; };
  const biq = (type, f, q = .7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const pan = v => ctx.createStereoPanner ? (p => (p.pan.value = v, p))(ctx.createStereoPanner()) : gain(1);
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };

  /* generadores de ambiente: sintetizados, sin archivos ni derechos */
  const GEN = {
    wind(out) {
      const s = loopSrc(brown), f = biq('bandpass', 420, .6), lfo = ctx.createOscillator(), lg = gain(260);
      lfo.frequency.value = .06; lfo.connect(lg).connect(f.frequency); lfo.start();
      s.connect(f).connect(gain(.9)).connect(out);
    },
    river(out) {
      loopSrc(brown).connect(biq('lowpass', 900)).connect(gain(.8)).connect(out);
      const s2 = loopSrc(white), bp = biq('bandpass', 2200, 1.4), g2 = gain(.08), lfo = ctx.createOscillator(), lg = gain(.05);
      lfo.frequency.value = .35; lfo.connect(lg).connect(g2.gain); lfo.start();
      s2.connect(bp).connect(g2).connect(out);
      const s3 = loopSrc(white), bp3 = biq('bandpass', 650, .9); s3.connect(bp3).connect(gain(.12)).connect(out);
    },
    water(out) {
      loopSrc(brown).connect(biq('lowpass', 520)).connect(gain(.35)).connect(out);
      return t => { // gotas y chapoteos suaves
        const o = ctx.createOscillator(), g = gain(0), p = pan(rnd(-.7, .7)); o.type = 'sine';
        const f0 = rnd(380, 700); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * rnd(1.8, 2.6), t + .07);
        env(g, t, .005, rnd(.05, .14), .12); o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + .25);
        return rnd(.35, 1.6);
      };
    },
    birds(out) {
      return t => {
        const n = Math.round(rnd(2, 6)), base = rnd(2400, 4600), p = pan(rnd(-.8, .8)), hp = biq('highpass', 1800); hp.connect(p).connect(out);
        for (let i = 0; i < n; i++) {
          const o = ctx.createOscillator(), g = gain(0), st = t + i * rnd(.09, .16), d = rnd(.05, .12); o.type = 'sine';
          o.frequency.setValueAtTime(base * rnd(.9, 1.1), st); o.frequency.exponentialRampToValueAtTime(base * rnd(.6, 1.5), st + d);
          env(g, st, .01, rnd(.04, .09), d); o.connect(g).connect(hp); o.start(st); o.stop(st + d + .1);
        }
        return rnd(1.4, 4.8);
      };
    },
    fire(out) {
      loopSrc(brown).connect(biq('lowpass', 380)).connect(gain(.55)).connect(out);
      const hp = biq('highpass', 1400); hp.connect(out);
      return t => { // chasquidos de leña
        const s = ctx.createBufferSource(), g = gain(0); s.buffer = white;
        env(g, t, .001, rnd(.05, .22), rnd(.008, .03)); s.connect(g).connect(hp); s.start(t, Math.random() * 3, .06);
        return rnd(.04, .45);
      };
    },
    bowls(out) {
      return t => { // cuenco tibetano
        const f = [174, 196, 220, 247][Math.floor(Math.random() * 4)], p = pan(rnd(-.4, .4)); p.connect(out);
        [[1, .22], [2.71, .1], [5.15, .04]].forEach(([m, a]) => [1, 1.004].forEach(dt => {
          const o = ctx.createOscillator(), g = gain(0); o.frequency.value = f * m * dt;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a / 2, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 9);
          o.connect(g).connect(p); o.start(t); o.stop(t + 9.2);
        }));
        return rnd(8, 12);
      };
    },
    crickets(out) {
      return t => {
        [-.6, .55].forEach((pv, k) => {
          const p = pan(pv); p.connect(out);
          for (let i = 0; i < 3; i++) {
            const o = ctx.createOscillator(), g = gain(0), st = t + k * .37 + i * .055; o.frequency.value = 4500 + k * 280;
            env(g, st, .004, .05, .03); o.connect(g).connect(p); o.start(st); o.stop(st + .06);
          }
        });
        return rnd(.75, 1.05);
      };
    },
  };

  function gen(k) {
    if (gens[k]) return gens[k];
    const g = gain(0); g.connect(master);
    const sched = GEN[k](g) || null;
    return (gens[k] = { g, sched, next: 0, active: false });
  }
  function track(name) {
    if (tracks[name]) return tracks[name];
    const a = new Audio(`audio/${name}.mp3`); a.loop = true; a.preload = 'auto'; a.volume = 0;
    return (tracks[name] = { a, v: 0, tv: 0, want: false });
  }
  let mvol = 0; // volumen general de la música (0 apagado / 1 encendido)
  setInterval(() => { // fundidos de música por volumen del elemento (en iOS el volumen es fijo: se pausa/reanuda)
    const tm = on && !ducked ? 1 : 0; mvol += (tm - mvol) * .12;
    for (const k in tracks) { const T = tracks[k]; T.v += (T.tv - T.v) * .06; const vol = Math.max(0, Math.min(1, T.v * mvol * .8)); T.a.volume = vol;
      if (vol < .003 && (!T.want || mvol < .02) && !T.a.paused) T.a.pause();
      else if (T.want && tm && T.a.paused && T.unlocked) T.a.play().catch(() => {}); }
  }, 50);
  function unlockAll() { // dentro del gesto del usuario: habilita todos los temas para que luego cambien solos
    Object.keys(SCENES).forEach(k => { const T = track(SCENES[k].m); if (T.unlocked) return; const pr = T.a.play(); if (pr) pr.then(() => { T.unlocked = true; if (!T.want) T.a.pause(); }).catch(() => {}); else T.unlocked = true; });
  }
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = gain(0); master.connect(ctx.destination); noiseBufs();
    setInterval(() => { // planificador de eventos sonoros
      if (!on || ducked) return; const now = ctx.currentTime;
      for (const k in gens) { const G = gens[k]; if (G.active && G.sched && now >= G.next - .2) G.next = Math.max(now, G.next) + G.sched(Math.max(now, G.next) + .05); }
    }, 120);
  }
  function scene(name) {
    if (!ctx || !SCENES[name]) return;
    cur = name; const sc = SCENES[name], now = ctx.currentTime;
    for (const k in tracks) if (k !== sc.m) { tracks[k].want = false; tracks[k].tv = 0; }
    const T = track(sc.m); T.want = true; T.tv = 1; if (T.a.paused) T.a.play().catch(() => {});
    for (const k in GEN) {
      const act = sc.a.includes(k);
      if (!act && !gens[k]) continue;
      const G = gen(k); G.active = act; G.g.gain.setTargetAtTime(act ? AMBV[k] : 0, now, 1.3);
      if (act && G.next < now) G.next = now + .3;
    }
  }
  function set(v) {
    on = v; if (btn) { btn.classList.toggle('on', v); btn.setAttribute('aria-pressed', String(v)); }
    if (v) {
      if (!ctx) init(); ctx.resume(); unlockAll();
      master.gain.setTargetAtTime(ducked ? 0 : 1, ctx.currentTime, .6);
      scene(cur || current());
    } else if (ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, .4);

    }
  }
  btn && btn.addEventListener('click', e => { e.stopPropagation(); started = true; wanted = !on; set(!on); });
  const first = e => {
    if (e.target.closest && e.target.closest('#sound')) return;
    if (started) { if (on && ctx) { ctx.resume(); unlockAll(); } return; } // reintenta desbloquear en cada gesto
    started = true; if (wanted) set(true);
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(ev => addEventListener(ev, first, true));
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : on && ctx.resume(); });

  const marks = $$('[data-snd]');
  function current() { let n = 'inicio'; const mid = innerHeight * .5; for (const m of marks) if (m.getBoundingClientRect().top < mid) n = m.dataset.snd; return n; }
  let lastCheck = 0;
  loops.push(t => { if (!on || t - lastCheck < 250) return; lastCheck = t; const n = current(); if (n !== cur) scene(n); });

  function ding(loud = 1) {
    if (started && !on && !wanted) return; // el visitante apagó el sonido
    try { if (!ctx) init(); ctx.resume(); } catch (e) { return; }
    const t = ctx.currentTime + .01, out = gain(.0001); out.connect(ctx.destination);
    out.gain.setValueAtTime(.0001, t); out.gain.exponentialRampToValueAtTime(.32 * loud, t + .006); out.gain.exponentialRampToValueAtTime(.0001, t + 2.2);
    [[1, 1], [2.76, .45], [5.4, .22], [8.9, .08]].forEach(([m, a]) => { const o = ctx.createOscillator(), g = gain(a); o.frequency.value = 1568 * m; o.connect(g).connect(out); o.start(t); o.stop(t + 2.3); });
  }
  return {
    ding,
    duck(v) { ducked = v; if (ctx && on) master.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, .4); },
    bowl() { if (!ctx || !on || ducked) return; const G = gen('bowls'); G.g.gain.setTargetAtTime(AMBV.bowls, ctx.currentTime, .3); G.sched && G.sched(ctx.currentTime + .05); if (!G.active) G.g.gain.setTargetAtTime(0, ctx.currentTime + 6, 1.5); },
    get on() { return on; },
    get scene() { return cur; },
  };
})();
window.ACaudio = AU;

requestAnimationFrame(tick);
if (reduce) return;

/* ================= LLUVIA DE ISOLOGOS ================= */
let rain = { intro() {}, burst() {} };
safe('lluvia', () => { rain = (() => {
  const host = document.createElement('div'); host.className = 'fx-rain'; document.body.appendChild(host);
  const st = makeCanvas(host, 'fx-c', true);
  const sprites = { white: [], sand: [] };
  const img = new Image();
  img.onload = () => {
    const mk = (col, blur) => {
      const s = 96, c = document.createElement('canvas'); c.width = c.height = s + 24; const x = c.getContext('2d');
      if (blur) x.filter = `blur(${blur}px)`;
      x.drawImage(img, 12, 12, s, s * 211 / 215);
      x.filter = 'none'; x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c;
    };
    sprites.white = [mk('#fffaf0', 0), mk('#fffaf0', 3)];
    sprites.sand = [mk('#b49a6c', 0), mk('#b49a6c', 3)];
  };
  img.src = 'img/flower.svg';
  const ps = []; const MAX = small ? 40 : 90;
  let mx = -999, my = -999;
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  function spawn(o = {}) {
    if (ps.length >= MAX) return;
    const depth = o.depth ?? rnd(.35, 1);
    ps.push({ x: o.x ?? rnd(-40, st.W + 40), y: o.y ?? rnd(-120, -30), vx: o.vx ?? rnd(-.3, .3), vy: o.vy ?? rnd(.4, 1) * depth,
      r: rnd(0, 6.28), vr: rnd(-.012, .012), s: (small ? 14 : 18) + depth * (small ? 16 : 26), depth, ph: rnd(0, 6.28), sw: rnd(.6, 1.4), g: o.g ?? 0 });
  }
  function intro() { const n = small ? 24 : 46; for (let i = 0; i < n; i++) setTimeout(() => spawn(), i * rnd(70, 160)); }
  function burst(x, y) { for (let i = 0; i < (small ? 16 : 30); i++) spawn({ x, y, vx: rnd(-4, 4), vy: rnd(-7, -2), g: .12, depth: rnd(.5, 1) }); }
  let lastAmb = 0;
  loops.push(t => {
    const { x, W, H } = st; x.clearRect(0, 0, W, H);
    if (t - lastAmb > 3200 && ps.length < 6) { lastAmb = t; spawn(); }
    const light = document.body.classList.contains('light');
    const set = light ? sprites.sand : sprites.white; if (!set.length) return;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      if (p.g) { p.vy += p.g; if (p.vy > 1.2 * p.depth) { p.g = 0; } p.vx *= .985; }
      const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
      if (d2 < 16900) { const d = Math.sqrt(d2) || 1, f = (1 - d / 130) * 2.4; p.vx += dx / d * f * .3; p.vy += dy / d * f * .15; p.vr += (Math.random() - .5) * .01; }
      p.vx *= .97; if (!p.g) p.vy += (rnd(.45, 1) * p.depth - p.vy) * .02;
      p.x += p.vx + Math.sin(t * .0012 * p.sw + p.ph) * .7 * p.depth; p.y += p.vy; p.r += p.vr + Math.sin(t * .001 + p.ph) * .004;
      if (p.y > H + 60 || p.x < -120 || p.x > W + 120) { ps.splice(i, 1); continue; }
      x.save(); x.globalAlpha = (light ? .55 : .75) * (.45 + p.depth * .55); x.translate(p.x, p.y); x.rotate(p.r);
      const sp = p.depth < .55 ? set[1] : set[0]; const s = p.s * 1.25; x.drawImage(sp, -s / 2, -s / 2, s, s); x.restore();
    }
  });
  return { intro, burst };
})(); });
document.addEventListener('ac:ready', () => setTimeout(() => rain.intro(), 400));
$$('#reserve,#chat,#mbar .res').forEach(b => {
  b.addEventListener('pointerenter', () => AU.ding(.55));
  b.addEventListener('click', () => AU.ding(1));
});
document.addEventListener('click', e => { const a = e.target.closest('a[href*="soybamo"]'); if (a) rain.burst(e.clientX, e.clientY); }, true);


/* ================= PUNTERO ================= */
if (!touch) safe('puntero', () => {
  document.documentElement.classList.add('has-cur');
  const ring = document.createElement('div'), dot = document.createElement('div');
  ring.className = 'cur-ring'; dot.className = 'cur-dot'; ring.innerHTML = '<span></span>'; document.body.append(ring, dot);
  const host = document.createElement('div'); host.className = 'fx-trail'; document.body.appendChild(host);
  const st = makeCanvas(host, 'fx-c', true), spr = glowSprite(255, 222, 160, 24);
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, shown = false, lastX = mx, lastY = my;
  const sparks = [];
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY;
    if (!shown) { shown = true; rx = mx; ry = my; document.documentElement.classList.add('cur-on'); }
    const d = Math.hypot(mx - lastX, my - lastY);
    if (d > 9) { lastX = mx; lastY = my; for (let i = 0; i < Math.min(3, d / 14); i++) sparks.push({ x: mx + rnd(-4, 4), y: my + rnd(-4, 4), vx: rnd(-.4, .4), vy: rnd(-.2, .6), l: 1, s: rnd(4, 9) }); }
    const t = e.target.closest ? e.target : null;
    const hot = t && t.closest('a,button,[role=button],label,select,input');
    const hide = t && t.closest('.gs,#hero .hstick');
    ring.classList.toggle('hot', !!hot && !hide); document.documentElement.classList.toggle('cur-hide', !!hide);
    const dark = t && t.closest('[data-tone="dark"]') && !t.closest('[data-tone="light"]');
    ring.classList.toggle('dk', !!dark); dot.classList.toggle('dk', !!dark);
  }, { passive: true });
  document.addEventListener('pointerleave', () => document.documentElement.classList.remove('cur-on'));
  addEventListener('pointerdown', () => ring.classList.add('down')); addEventListener('pointerup', () => ring.classList.remove('down'));
  loops.push(() => {
    rx += (mx - rx) * .18; ry += (my - ry) * .18;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
    const { x, W, H } = st; x.clearRect(0, 0, W, H); if (!sparks.length) return; x.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.x += p.vx; p.y += p.vy; p.l -= .03; if (p.l <= 0) { sparks.splice(i, 1); continue; } x.globalAlpha = p.l * .8; const z = p.s * p.l; x.drawImage(spr, p.x - z, p.y - z, z * 2, z * 2); }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  });
});

/* ================= LUCIÉRNAGAS ================= */
const ffSprite = glowSprite(255, 206, 110, 40);
function fireflies(host) {
  const n = Math.round((+host.dataset.ff || 24) * (small ? .5 : 1));
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const st = makeCanvas(host, 'fx-ff'); watch(host);
  const ps = Array.from({ length: n }, () => ({ x: Math.random(), y: rnd(.3, 1), a: rnd(0, 6.28), sp: rnd(.12, .4), f: rnd(.6, 1.8), ph: rnd(0, 6.28), s: rnd(10, 22) }));
  loops.push(t => {
    if (!vis.get(host)) return; const { x, W, H } = st; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    for (const p of ps) {
      p.a += (Math.random() - .5) * .25; p.x += Math.cos(p.a) * p.sp / W; p.y += Math.sin(p.a) * p.sp / H - .00004;
      if (p.x < 0) p.x = 1; if (p.x > 1) p.x = 0; if (p.y < .2) p.a = 1.57; if (p.y > 1) p.a = -1.57;
      const fl = Math.max(0, Math.sin(t * .0016 * p.f + p.ph)); x.globalAlpha = fl * fl * .95;
      x.drawImage(ffSprite, p.x * W - p.s / 2, p.y * H - p.s / 2, p.s, p.s);
    }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  });
}
$$('[data-ff]').forEach(h => safe('luciernagas', () => fireflies(h)));

/* ================= POLVO DE LUZ (rayos de sol del bosque) ================= */
const dustSprite = glowSprite(255, 214, 140, 24);
$$('[data-dust]').forEach(host => safe('polvo', () => {
  const st = makeCanvas(host, 'fx-dust'); watch(host);
  const N = small ? 60 : 130;
  const ps = Array.from({ length: N }, () => ({ u: Math.random(), v: Math.random(), sp: rnd(.00004, .00016), s: rnd(2, 6), ph: rnd(0, 6.28), f: rnd(.5, 1.5) }));
  loops.push(t => {
    if (!vis.get(host)) return; const { x, W, H } = st; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    for (const p of ps) {
      p.v -= p.sp; p.u += p.sp * .5 + Math.sin(t * .0004 + p.ph) * .00005; if (p.v < -.05) { p.v = 1.05; p.u = Math.random(); }
      const bx = p.u * W, by = p.v * H; const beam = Math.sin((bx * .9 + by * .55) / W * 18 + 1.2); // franjas diagonales de luz
      const a = Math.max(0, beam) ** 2 * (.35 + .65 * Math.abs(Math.sin(t * .001 * p.f + p.ph)));
      if (a < .03) continue; x.globalAlpha = a * .8; x.drawImage(dustSprite, bx - p.s, by - p.s, p.s * 2, p.s * 2);
    }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  });
}));

/* ================= ONDAS EN EL AGUA (WebGL) ================= */
$$('img[data-ripple]').forEach(img => safe('ondas', () => {
  const host = img.parentNode, c = document.createElement('canvas'); c.className = 'fx-rip';
  const gl = c.getContext('webgl', { premultipliedAlpha: false, antialias: false }); if (!gl) return;
  const vs = 'attribute vec2 a;varying vec2 uv;void main(){uv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const fs = `precision mediump float;varying vec2 uv;uniform sampler2D tex;uniform vec2 res,ir;uniform float t;uniform vec4 rp[10];
  void main(){vec2 p=uv*res;vec2 off=vec2(0.);float hl=0.;
  for(int i=0;i<10;i++){vec4 r=rp[i];float age=t-r.z;if(age<0.||age>3.5)continue;vec2 d=p-r.xy;float dist=length(d);
  float front=age*240.+30.;float w=sin(dist*.07-age*8.)*exp(-age*1.3)*r.w*smoothstep(front,front-120.,dist)*smoothstep(0.,40.,dist);
  off+=normalize(d+.001)*w;hl+=w;}
  vec2 q=(p+off)/res;float ra=res.x/res.y,ia=ir.x/ir.y;vec2 s=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);vec2 tc=(q-.5)*s+.5;
  vec4 col=texture2D(tex,clamp(tc,0.,1.));gl_FragColor=vec4(col.rgb+hl*.035,1.);}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const al = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const tx = gl.createTexture(); const rip = new Float32Array(40).fill(-99); let ri = 0, ready = false, W = 0, H = 0, t0 = performance.now(), lastSpawn = 0, active = 0, dirty = true;
  const src = (location.protocol === 'file:' && window.AC_POOL_TEX) ? Object.assign(new Image(), { src: window.AC_POOL_TEX }) : img;
  const load = () => {
    gl.bindTexture(gl.TEXTURE_2D, tx);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { console.warn('[Alma Calma] ondas no disponibles con archivos locales'); return; }
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform2f(U('ir'), src.naturalWidth, src.naturalHeight); ready = true; host.insertBefore(c, img.nextSibling); img.style.visibility = 'hidden'; dirty = true;
  };
  src.complete && src.naturalWidth ? load() : src.addEventListener('load', load, { once: true });
  const fit = () => { const r = img.getBoundingClientRect(); W = r.width; H = r.height; c.width = W * Math.min(DPR, 1.5); c.height = H * Math.min(DPR, 1.5); gl.viewport(0, 0, c.width, c.height); gl.uniform2f(U('res'), W, H); dirty = true; };
  new ResizeObserver(fit).observe(img); fit(); watch(host);
  const add = (e, amp) => { const r = c.getBoundingClientRect(); const now = (performance.now() - t0) / 1000; rip.set([e.clientX - r.left, e.clientY - r.top, now, amp], ri * 4); ri = (ri + 1) % 10; active = now + 3.6; };
  host.addEventListener('pointermove', e => { const n = performance.now(); if (n - lastSpawn > 110) { lastSpawn = n; add(e, 5); } });
  host.addEventListener('pointerdown', e => add(e, 13));
  let wasVis = false, lastAuto = 0;
  const auto = amp => { const r = c.getBoundingClientRect(); add({ clientX: r.left + rnd(.2, .8) * r.width, clientY: r.top + rnd(.35, .8) * r.height }, amp); };
  loops.push(t => {
    if (!ready) return; const v = vis.get(host);
    if (v && !wasVis) { auto(11); setTimeout(() => auto(8), 700); setTimeout(() => auto(9), 1500); lastAuto = t; }
    wasVis = v; if (!v) return;
    if (touch && t - lastAuto > 4500) { lastAuto = t; auto(8); }
    c.style.transform = img.style.transform;
    const now = (performance.now() - t0) / 1000; if (now > active && !dirty) return; dirty = false;
    gl.uniform1f(U('t'), now); gl.uniform4fv(U('rp'), rip); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
}));

/* ================= RESPIRÁ CON ALMA CALMA ================= */
const br = $('#breathe');
if (br) safe('respira', () => {
  const txt = $('#bt', br), sub = $('#bs', br); let startT = null, phase = -1;
  watch(br);
  loops.push(t => {
    const v = vis.get(br);
    if (!v) { if (startT !== null) { br.classList.remove('run'); startT = null; phase = -1; } return; }
    if (startT === null) { startT = t; br.classList.add('run'); }
    const s = ((t - startT) / 1000) % 12; const ph = s < 4 ? 0 : s < 6 ? 1 : 2;
    if (ph !== phase) { phase = ph; txt.textContent = ['Inhalá…', 'Sostené…', 'Exhalá…'][ph]; if (ph === 0) AU.bowl(); }
    sub.style.setProperty('--p', (s / 12).toFixed(3));
  });
});

/* ================= CIELO ASTROBEER ================= */
const sky = $('#astro');
if (sky) safe('cielo', () => {
  const stage = $('.astro-stick', sky), st = makeCanvas(stage, 'fx-sky'); watch(sky);
  const stars = Array.from({ length: small ? 220 : 420 }, () => ({ x: Math.random(), y: Math.random(), m: Math.random() ** 3 * 1.6 + .3, ph: rnd(0, 6.28), f: rnd(.4, 1.6) }));
  // constelaciones del cielo del sur (posiciones aproximadas, estilizadas)
  const C = [
    { n: 'Cruz del Sur', s: [[.70, .60], [.69, .40], [.635, .50], [.755, .485], [.725, .545]], l: [[0, 1], [2, 3]], lab: [.66, .66] },
    { n: 'Punteros', s: [[.86, .70], [.805, .715]], l: [[0, 1]], lab: [.80, .77] },
    { n: 'Las Tres Marías · Orión', s: [[.40, .10], [.53, .13], [.445, .265], [.47, .28], [.495, .295], [.42, .45], [.55, .46]], l: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]], lab: [.40, .07] },
  ];
  const segs = []; C.forEach(c => c.l.forEach(([a, b]) => segs.push([c.s[a], c.s[b]])));
  const ssp = glowSprite(200, 220, 255, 32);
  let shoot = null;
  loops.push(t => {
    if (!vis.get(sky)) return;
    const r = sky.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight));
    const { x, W, H } = st; x.clearRect(0, 0, W, H);
    const ox = (p - .5) * 30; x.globalCompositeOperation = 'lighter';
    for (const s of stars) { const a = .35 + .65 * Math.abs(Math.sin(t * .0008 * s.f + s.ph)); x.globalAlpha = a * Math.min(1, s.m); const z = s.m * 2.6; x.drawImage(ssp, s.x * W + ox * s.m - z * 2, s.y * H - z * 2, z * 4, z * 4); }
    // líneas que se dibujan con el scroll
    const lp = clamp((p - .12) / .6) * segs.length;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = .55; x.strokeStyle = '#cfe0ff'; x.lineWidth = 1;
    segs.forEach((sg, i) => { const k = clamp(lp - i); if (k <= 0) return; const [a, b] = sg; const ax = a[0] * W + ox, ay = a[1] * H; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + (b[0] * W + ox - ax) * k, ay + (b[1] * H - ay) * k); x.stroke(); });
    x.globalCompositeOperation = 'lighter';
    C.forEach(c => c.s.forEach(([sx, sy]) => { x.globalAlpha = .95; const z = 7 + 2 * Math.sin(t * .002 + sx * 9); x.drawImage(ssp, sx * W + ox - z, sy * H - z, z * 2, z * 2); }));
    x.globalCompositeOperation = 'source-over';
    x.font = '400 12px Montserrat, sans-serif'; x.fillStyle = '#dfe8ff';
    C.forEach((c, i) => { const k = clamp(lp - segs.length * (i / C.length) - 1); if (k <= 0) return; x.globalAlpha = k * .7; x.fillText(c.n, c.lab[0] * W + ox, c.lab[1] * H); });
    // estrella fugaz de vez en cuando
    if (!shoot && Math.random() < .004) shoot = { x: rnd(.1, .7) * W, y: rnd(.05, .35) * H, t };
    if (shoot) { const k = (t - shoot.t) / 900; if (k > 1) shoot = null; else { const gx = x.createLinearGradient(shoot.x + k * 260, shoot.y + k * 110, shoot.x + k * 260 - 120, shoot.y + k * 110 - 50); gx.addColorStop(0, 'rgba(255,255,255,.9)'); gx.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = 1 - k; x.strokeStyle = gx; x.lineWidth = 1.5; x.beginPath(); x.moveTo(shoot.x + k * 260, shoot.y + k * 110); x.lineTo(shoot.x + k * 260 - 120, shoot.y + k * 110 - 50); x.stroke(); } }
    x.globalAlpha = 1;
  });
});

})();
