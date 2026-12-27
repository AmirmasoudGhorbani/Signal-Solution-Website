/* ============================================================
   TV Signal Solutions — New Year theme
   Between data-show-from and data-show-until (by the date in
   Auckland) the greeting replaces the hero kicker, and the hero
   particles form "2027" and fireworks before the usual shapes.
   Must load before hero.js, which reads window.TVS_SEASON.
   ============================================================ */
(function () {
  "use strict";

  const greeting = document.querySelector("[data-new-year]");
  if (!greeting) return;
  const kicker = document.getElementById("hero-kicker");

  function todayInAuckland() {
    const parts = {};
    new Intl.DateTimeFormat("en-NZ", {
      timeZone: "Pacific/Auckland",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .forEach((part) => (parts[part.type] = part.value));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function isOn() {
    const today = todayInAuckland();
    const { showFrom, showUntil } = greeting.dataset;
    return today >= showFrom && today <= showUntil;
  }

  function update() {
    const on = isOn();
    greeting.hidden = !on;
    if (kicker) kicker.hidden = on;
    document.documentElement.classList.toggle("is-new-year", on);
  }

  const phone = window.matchMedia("(max-width: 780px)").matches;
  // hero.js draws larger particles for brighter pixels
  const COLOUR = phone ? "#35587a" : "#5f86a8";

  const svg = (height, body) =>
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${height}">${body}</svg>`
    );

  // Digits drawn as strokes, so the shape never depends on a font loading.
  function yearShape(height, transform) {
    const two = "M12 48A40 40 0 0 1 92 48C92 88 12 112 12 158H94";
    const zero = "M52 8C84 8 92 40 92 83S84 158 52 158 12 126 12 83 20 8 52 8Z";
    const seven = "M10 10H94L40 158";
    const digits = [two, zero, two, seven]
      .map((d, i) => `<path transform="translate(${i * 128})" d="${d}"/>`)
      .join("");
    return svg(
      height,
      `<g transform="${transform}" fill="none" stroke="${COLOUR}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round">${digits}</g>`
    );
  }

  // bursts: [centre x, centre y, radius, rays]
  function fireworksShape(height, strokeWidth, bursts) {
    let lines = "";
    bursts.forEach(([cx, cy, radius, rays]) => {
      for (let i = 0; i < rays; i++) {
        const angle = (i / rays) * Math.PI * 2;
        const at = (r) =>
          `${(cx + Math.cos(angle) * r).toFixed(1)} ${(cy + Math.sin(angle) * r).toFixed(1)}`;
        const from = radius * (i % 2 ? 0.2 : 0.36);
        const to = radius * (i % 2 ? 0.7 : 1);
        lines += `<path d="M${at(from)}L${at(to)}"/>`;
      }
    });
    return svg(
      height,
      `<g stroke="${COLOUR}" stroke-width="${strokeWidth}" stroke-linecap="round">${lines}</g>`
    );
  }

  // Wide screens have room beside the text. On phones the shapes get their
  // own strip above the greeting, so they never sit behind the headline.
  function season() {
    if (!phone)
      return {
        shapes: [
          yearShape(600, "translate(104 235) scale(.8)"),
          fireworksShape(600, 4, [
            [330, 265, 180, 32],
            [165, 440, 85, 18],
            [452, 468, 62, 14],
          ]),
        ],
      };
    return {
      phone: { width: 210, centreY: 118 },
      shapes: [
        yearShape(210, "translate(0 10) scale(1.2)"),
        fireworksShape(210, 7, [
          [105, 105, 98, 14],
          [330, 105, 98, 14],
          [520, 105, 74, 12],
        ]),
      ],
    };
  }

  update();
  if (isOn()) window.TVS_SEASON = season();
  // A tab left open past midnight catches up while open or on return.
  setInterval(update, 60000);
  document.addEventListener("visibilitychange", update);
})();
