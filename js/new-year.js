/* ============================================================
   TV Signal Solutions — New Year theme
   Between data-show-from and data-show-until (by the date in
   Auckland) the greeting replaces the hero kicker, and a scene of
   fireworks over the Sky Tower replaces the particle hero.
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
    })
      .formatToParts(new Date())
      .forEach((part) => (parts[part.type] = part.value));
    const today = `${parts.year}-${parts.month}-${parts.day}`;
    const { showFrom, showUntil } = greeting.dataset;
    return today >= showFrom && today <= showUntil;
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

  /* ---------- a tab left open past midnight goes back to normal ---------- */
  const timer = setInterval(check, 60000);
  document.addEventListener("visibilitychange", check);

  function check() {
    if (isOn()) return;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
    stopFireworks();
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
})();
