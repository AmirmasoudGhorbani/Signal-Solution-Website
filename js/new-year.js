/* ============================================================
   TV Signal Solutions — New Year theme
   From data-show-from until data-show-until (by the clock in
   Auckland) a sparkler writes the greeting in place of the hero
   kicker, and a scene of fireworks over the Sky Tower replaces the
   particle hero.
   Outside those dates nothing is built and no picture is loaded.
   ============================================================ */
(function () {
  "use strict";

  const greeting = document.querySelector("[data-new-year]");
  const hero = document.querySelector(".hero");
  if (!greeting || !hero) return;

  const root = document.documentElement;
  const kicker = document.getElementById("hero-kicker");
  const PHONE = "(max-width: 780px)";
  const IMG = "assets/new-year/";

  function isOn() {
    const parts = {};
    new Intl.DateTimeFormat("en-NZ", {
      timeZone: "Pacific/Auckland",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .forEach((part) => (parts[part.type] = part.value));
    const now = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
    const { showFrom, showUntil } = greeting.dataset;
    return now >= showFrom && now < showUntil;
  }

  if (!isOn()) return;

  /* ---------- show it ---------- */
  root.classList.add("is-new-year");
  greeting.hidden = false;
  if (kicker) kicker.hidden = true;

  const scene = document.createElement("div");
  scene.className = "ny-scene";
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = `
    <canvas></canvas>
    <picture>
      <source media="${PHONE}" srcset="${IMG}city-phone.webp" width="1170" height="468">
      <img class="ny-city" src="${IMG}city.webp" width="1640" height="1632" alt="">
    </picture>
    <picture>
      <source media="${PHONE}" srcset="${IMG}roof-phone.webp" width="420" height="476">
      <img class="ny-roof" src="${IMG}roof.webp" width="840" height="952" alt="">
    </picture>`;
  hero.appendChild(scene);
  const stopFireworks = fireworks(scene.querySelector("canvas"));
  const stopGreeting = sparklerGreeting(greeting);

  /* ---------- a tab left open past the end goes back to normal ---------- */
  const timer = setInterval(check, 60000);
  document.addEventListener("visibilitychange", check);

  function check() {
    if (isOn()) return;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
    stopFireworks();
    stopGreeting();
    scene.remove();
    root.classList.remove("is-new-year");
    greeting.hidden = true;
    if (kicker) kicker.hidden = false;
    // hero.js skipped itself while the scene was on
    const script = document.createElement("script");
    script.src = "js/hero.js";
    document.body.appendChild(script);
  }

  /* ---------- fireworks ----------
     Every burst is a pure function of time, so nothing builds up in
     memory and a still frame can be drawn for reduced motion. */
  function fireworks(canvas) {
    const ctx = canvas.getContext("2d");
    const phoneQuery = window.matchMedia(PHONE);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const GOLD = "#ffd25e";
    const CYAN = "#61d4ff";
    const ICE = "#eaf6ff";
    const AMBER = "#ff9d5c";
    // Positions in scene units: 820 wide on large screens, 390 on phones.
    const WIDE = {
      width: 820,
      sparks: 190,
      drop: 55,
      line: 1,
      ground: 700,
      bursts: [
        { x: 470, y: 250, r: 165, colour: GOLD },
        { x: 255, y: 330, r: 118, colour: CYAN },
        { x: 675, y: 320, r: 112, colour: ICE },
        { x: 375, y: 135, r: 80, colour: ICE },
        { x: 600, y: 470, r: 66, colour: AMBER },
        { x: 585, y: 150, r: 92, colour: CYAN },
      ],
    };
    const NARROW = {
      width: 390,
      sparks: 74,
      drop: 11,
      line: 0.6,
      ground: 140,
      bursts: [
        { x: 268, y: 40, r: 34, colour: GOLD },
        { x: 184, y: 42, r: 27, colour: CYAN },
        { x: 342, y: 50, r: 27, colour: ICE },
        { x: 226, y: 66, r: 18, colour: AMBER },
      ],
    };
    const RISE = 700; // ms for a rocket to climb
    const LIFE = 2900; // ms from burst to gone
    const GAP = 580; // ms between rockets
    const TRAIL = 7;

    let set = WIDE;
    let scale = 1;
    let frame = 0;
    let onScreen = true;
    // Begin mid-show, so the sky is never empty when the page opens.
    const begin = performance.now() - 6500;

    function random(seed) {
      let s = (seed * 7919 + 17) % 2147483647;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    }

    const glows = {};
    function glow(colour) {
      if (glows[colour]) return glows[colour];
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      const g = c.getContext("2d");
      const fill = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      fill.addColorStop(0, "#fff");
      fill.addColorStop(0.2, colour);
      fill.addColorStop(0.45, colour + "55");
      fill.addColorStop(1, colour + "00");
      g.fillStyle = fill;
      g.fillRect(0, 0, 32, 32);
      return (glows[colour] = c);
    }

    // The sparks of the last few bursts; older ones are dropped.
    const cache = new Map();
    function sparksOf(n) {
      if (cache.has(n)) return cache.get(n);
      const rnd = random(n + 1);
      const sparks = Array.from({ length: set.sparks }, () => {
        const angle = rnd() * Math.PI * 2;
        const reach = 1.25 * Math.sqrt(0.1 + 0.9 * rnd());
        return {
          x: Math.cos(angle) * reach,
          y: Math.sin(angle) * reach,
          size: set.line * (0.6 + rnd()),
          light: 0.45 + 0.55 * rnd(),
          flicker: rnd() * 6.3,
        };
      });
      cache.set(n, sparks);
      if (cache.size > 8) cache.delete(cache.keys().next().value);
      return sparks;
    }

    function drawRocket(burst, t) {
      const y = (k) => set.ground + (burst.y - set.ground) * (1 - (1 - k) ** 2);
      const head = y(t);
      const tail = y(Math.max(0, t - 0.22));
      const fade = ctx.createLinearGradient(0, head, 0, tail + 0.01);
      fade.addColorStop(0, burst.colour);
      fade.addColorStop(1, burst.colour + "00");
      ctx.globalAlpha = 0.7 * (1 - t * 0.5);
      ctx.strokeStyle = fade;
      ctx.lineWidth = set.line * 1.6;
      ctx.beginPath();
      ctx.moveTo(burst.x, head);
      ctx.lineTo(burst.x, tail);
      ctx.stroke();
    }

    function drawBurst(n, burst, t) {
      const sparks = sparksOf(n);
      const fade = t < 0.4 ? 1 : Math.max(0, 1 - (t - 0.4) / 0.6) ** 1.6;
      const at = (k) => [1 - (1 - k) ** 4, set.drop * k * k];

      // light on the sky around the burst
      ctx.globalAlpha = 0.16 * fade;
      const halo = burst.r * 2.4;
      ctx.drawImage(glow(burst.colour), burst.x - halo / 2, burst.y - halo / 2, halo, halo);

      ctx.strokeStyle = burst.colour;
      ctx.lineWidth = set.line * 1.1;
      for (let j = 0; j < TRAIL; j++) {
        const [o1, d1] = at(Math.max(0, t - 0.036 * j));
        const [o2, d2] = at(Math.max(0, t - 0.036 * (j + 1)));
        ctx.globalAlpha = 0.6 * fade * (1 - j / TRAIL);
        ctx.beginPath();
        for (const s of sparks) {
          ctx.moveTo(burst.x + s.x * burst.r * o1, burst.y + s.y * burst.r * o1 + d1);
          ctx.lineTo(burst.x + s.x * burst.r * o2, burst.y + s.y * burst.r * o2 + d2);
        }
        ctx.stroke();
      }

      const [o, d] = at(t);
      const sprite = glow(burst.colour);
      for (const s of sparks) {
        const twinkle = t < 0.35 ? 1 : 0.55 + 0.45 * Math.sin(t * 60 + s.flicker);
        const size = s.size * 6.8;
        ctx.globalAlpha = s.light * fade * twinkle;
        ctx.drawImage(
          sprite,
          burst.x + s.x * burst.r * o - size / 2,
          burst.y + s.y * burst.r * o + d - size / 2,
          size,
          size
        );
      }
    }

    function clear() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
    }

    function drawAt(now) {
      clear();
      const elapsed = now - begin;
      const last = Math.floor(elapsed / GAP);
      const first = Math.max(0, last - Math.ceil((RISE + LIFE) / GAP));
      for (let n = first; n <= last; n++) {
        const age = elapsed - n * GAP;
        const burst = set.bursts[n % set.bursts.length];
        if (age < RISE) drawRocket(burst, age / RISE);
        else if (age < RISE + LIFE) drawBurst(n, burst, (age - RISE) / LIFE);
      }
    }

    function drawStill() {
      clear();
      set.bursts.slice(0, 5).forEach((burst, n) => drawBurst(n, burst, 0.36));
    }

    function tick(now) {
      drawAt(now);
      frame = requestAnimationFrame(tick);
    }

    function play() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (calm.matches) drawStill();
      else if (onScreen && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function resize() {
      const box = canvas.getBoundingClientRect();
      if (!box.width) return;
      const next = phoneQuery.matches ? NARROW : WIDE;
      if (next !== set) cache.clear();
      set = next;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      scale = canvas.width / set.width;
      play();
    }

    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const view = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      play();
    });
    view.observe(canvas);
    document.addEventListener("visibilitychange", play);
    calm.addEventListener("change", play);

    return function stop() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.disconnect();
      document.removeEventListener("visibilitychange", play);
      calm.removeEventListener("change", play);
    };
  }

  /* ---------- the greeting ----------
     A sparkler writes "Happy New Year", then the letters keep glowing.
     The real text stays in the page for screen readers. */
  function sparklerGreeting(host) {
    // Pen strokes in a box 233 wide and 33 tall.
    // Lettering: Hershey script, a public single-line typeface.
    const WIDTH = 233;
    const HEIGHT = 33;
    const STROKES = [
      "6,7 4,6 3,4 3,3 4,1 6,0 7,0 9,1 10,3 10,5 9,9 7,15 5,19 3,21 1,21 0,20 0,18",
      "6,12 15,9 17,8 20,6 22,4 23,2 23,1 22,0 21,0 19,2 17,6 15,12 14,17 14,20 15,21 16,21 18,20 19,19 21,16",
      "32,15 31,13 29,12 27,12 25,13 24,14 23,16 23,18 24,20 26,21 28,21 30,20 31,18 33,12 32,17 32,20 33,21 34,21 36,20 37,19 39,16 41,13 42,11 41,15 35,33",
      "41,15 42,13 44,12 46,12 48,13 49,15 49,17 48,19 47,20 45,21",
      "41,20 43,21 46,21 49,20 51,19 54,16 56,13 57,11 56,15 50,33",
      "56,15 57,13 59,12 61,12 63,13 64,15 64,17 63,19 62,20 60,21",
      "56,20 58,21 61,21 64,20 66,19 69,16 71,12 69,18 69,20 70,21 72,21 74,20 76,18 78,15",
      "79,12 73,30 72,32 70,33 69,32 69,30 70,27 73,24 76,22 78,21 81,19 84,16",
      "105,7 103,6 102,4 102,3 103,1 105,0 106,0 108,1 109,3 109,5 108,10 107,14 105,21",
      "107,14 110,6 112,2 113,1 115,0 117,0 119,1 120,3 120,5 119,10 117,17 117,20 118,21 119,21 121,20 122,19 124,16",
      "125,19 127,18 128,17 129,15 129,13 128,12 127,12 125,13 124,15 124,18 125,20 127,21 129,21 131,20 132,19 134,16",
      "137,12 135,14 134,17 134,19 135,21 137,21 139,20 141,18",
      "143,12 141,18 141,20 142,21 144,21 146,20 148,18 149,15 149,12 150,16 151,17 153,17 155,16",
      "176,7 174,6 173,4 173,3 174,1 176,0 177,0 179,1 180,3 180,5 179,9 178,12 177,16 177,18 178,20 179,21 181,21 183,20 185,18 187,15 188,13 190,7",
      "192,0 190,7 187,17 185,23 183,28 181,32 179,33 178,32 178,30 179,27 181,24 184,21 187,19 192,16",
      "195,19 197,18 198,17 199,15 199,13 198,12 197,12 195,13 194,15 194,18 195,20 197,21 199,21 201,20 202,19 204,16",
      "213,15 212,13 210,12 208,12 206,13 205,14 204,16 204,18 205,20 207,21 209,21 211,20 212,18 214,12 213,17 213,20 214,21 215,21 217,20 218,19 220,16 222,13 223,11 223,13 226,13 227,14 227,16 226,19 226,20 227,21 228,21 230,20 231,19 233,16",
    ];
    const START = 0.7; // seconds
    const TIME = 3.8;
    const ROOM = 26; // space around the letters for glow and sparks
    const LAYERS = [
      [9, "rgba(232,120,31,0.10)"],
      [5, "rgba(255,150,50,0.20)"],
      [2.6, "rgba(255,190,80,0.55)"],
      [1.35, "#ffe9b0"],
    ];

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const between = (min, max) => min + Math.random() * (max - min);
    const { strokes, length } = buildPath();

    let clock = 0;
    let last = 0;
    let frame = 0;
    let onScreen = true;
    let scale = 1;
    let finished = null;
    let embers = [];

    // Smooth points, each knowing how far along the writing it is.
    // Lifting the pen between strokes counts for a third of the distance.
    function buildPath() {
      let total = 0;
      let previous = null;
      const all = STROKES.map((text) => {
        const p = text.split(" ").map((pair) => pair.split(",").map(Number));
        const points = [];
        for (let i = 0; i < p.length - 1; i++) {
          const a = p[Math.max(0, i - 1)];
          const b = p[i];
          const c = p[i + 1];
          const d = p[Math.min(p.length - 1, i + 2)];
          for (let k = i ? 1 : 0; k <= 5; k++) {
            const t = k / 5;
            const [x, y] = [0, 1].map(
              (n) =>
                0.5 *
                (2 * b[n] +
                  (c[n] - a[n]) * t +
                  (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t ** 2 +
                  (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)
            );
            if (previous) {
              const step = Math.hypot(x - previous.x, y - previous.y);
              total += points.length ? step : step / 3;
            }
            previous = { x, y, at: total };
            points.push(previous);
          }
        }
        return points;
      });
      return { strokes: all, length: total };
    }

    function prepare(target) {
      target.setTransform(scale, 0, 0, scale, ROOM * scale, ROOM * scale);
      target.globalCompositeOperation = "lighter";
      target.lineCap = target.lineJoin = "round";
    }

    function trace(target, from, to) {
      target.beginPath();
      for (const points of strokes) {
        if (points[0].at > to || points[points.length - 1].at < from) continue;
        let pen = false;
        for (const p of points) {
          if (p.at < from || p.at > to) continue;
          if (pen) target.lineTo(p.x, p.y);
          else target.moveTo(p.x, p.y);
          pen = true;
        }
      }
      target.stroke();
    }

    function write(target, to) {
      for (const [size, colour] of LAYERS) {
        target.lineWidth = size;
        target.strokeStyle = colour;
        trace(target, 0, to);
      }
    }

    // Once complete the letters never change, so they are kept as a picture.
    function drawFinished() {
      if (!finished) {
        finished = document.createElement("canvas");
        finished.width = canvas.width;
        finished.height = canvas.height;
        const target = finished.getContext("2d");
        prepare(target);
        write(target, length);
      }
      ctx.drawImage(finished, -ROOM, -ROOM, canvas.width / scale, canvas.height / scale);
    }

    function dropEmber({ x, y }, force) {
      const angle = between(0, Math.PI * 2);
      const speed = between(6, 60) * force;
      embers.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 16 * force,
        age: 0,
        life: between(0.4, 1),
        size: between(0.35, 0.9),
      });
    }

    function drawEmbers(dt) {
      embers = embers.filter((e) => (e.age += dt) < e.life);
      for (const e of embers) {
        e.vy += 90 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const left = 1 - e.age / e.life;
        ctx.globalAlpha = left;
        ctx.strokeStyle = left > 0.7 ? "#fff0cf" : left > 0.35 ? "#ffc558" : "#ff9040";
        ctx.lineWidth = e.size;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x - e.vx * 0.035, e.y - e.vy * 0.035);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawSparkler({ x, y }) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 24);
      glow.addColorStop(0, "rgba(255,240,205,0.95)");
      glow.addColorStop(0.12, "rgba(255,205,105,0.55)");
      glow.addColorStop(0.45, "rgba(255,150,50,0.16)");
      glow.addColorStop(1, "rgba(255,130,40,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 24, y - 24, 48, 48);
      ctx.strokeStyle = "#ffe9c2";
      for (let i = 0; i < 22; i++) {
        const angle = between(0, Math.PI * 2);
        const reach = between(4, 17);
        const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
        ctx.globalAlpha = between(0.3, 1);
        ctx.lineWidth = between(0.25, 0.65);
        ctx.beginPath();
        ctx.moveTo(x + dx * 0.25, y + dy * 0.25);
        ctx.lineTo(x + dx, y + dy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function draw(dt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      prepare(ctx);
      const progress = calm.matches ? 1 : (clock - START) / TIME;
      if (progress >= 1) {
        if (!calm.matches) ctx.globalAlpha = 0.92 + 0.08 * Math.sin(clock * 1.7);
        drawFinished();
        ctx.globalAlpha = 1;
        if (!calm.matches && Math.random() < dt * 5) {
          const points = strokes[Math.floor(Math.random() * strokes.length)];
          dropEmber(points[Math.floor(Math.random() * points.length)], 0.25);
        }
      } else if (progress > 0) {
        const to = length * progress;
        write(ctx, to);
        // still white-hot just behind the sparkler
        ctx.strokeStyle = "rgba(255,250,235,0.9)";
        ctx.lineWidth = 1.6;
        trace(ctx, to - 26, to);
        const stroke = strokes.find((points) => points[points.length - 1].at >= to);
        const pen = stroke.find((p) => p.at >= to);
        for (let i = 0; i < 3; i++) dropEmber(pen, 1);
        drawSparkler(pen);
      }
      drawEmbers(dt);
    }

    function tick(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      clock += dt;
      draw(dt);
      frame = requestAnimationFrame(tick);
    }

    function play() {
      cancelAnimationFrame(frame);
      frame = last = 0;
      if (calm.matches) draw(0);
      else if (onScreen && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function resize() {
      const width = host.clientWidth;
      if (!width) return;
      const unit = width / WIDTH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      scale = unit * dpr;
      canvas.style.inset = `${-ROOM * unit}px`;
      canvas.style.width = `${(WIDTH + ROOM * 2) * unit}px`;
      canvas.style.height = `${(HEIGHT + ROOM * 2) * unit}px`;
      canvas.width = Math.round((WIDTH + ROOM * 2) * scale);
      canvas.height = Math.round((HEIGHT + ROOM * 2) * scale);
      finished = null;
      draw(0);
      play();
    }

    const sizes = new ResizeObserver(resize);
    sizes.observe(host);
    const view = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      play();
    });
    view.observe(host);
    document.addEventListener("visibilitychange", play);
    calm.addEventListener("change", play);

    return function stop() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.disconnect();
      document.removeEventListener("visibilitychange", play);
      calm.removeEventListener("change", play);
      canvas.remove();
    };
  }
})();
