/* Hero particles: dish, then satellite, then the Auckland coastline, where
   they settle. The GPU moves the points; this file only updates a few numbers
   per frame, and does nothing at all while the hero is off screen. */
(function () {
  const canvas = document.getElementById("hero-canvas");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  if (!gl) return;

  const SHAPES = 3;
  const GATHER_MS = 2200;
  const HOLD_MS = 3200;
  const MORPH_MS = 2400;
  const FRAME_MS = 1000 / 61;
  const wide = window.matchMedia("(min-width: 800px)");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const VERTEX = `
    attribute vec3 a; attribute vec3 b; attribute vec4 seed;
    uniform vec2 size, origin; uniform vec3 pointer;
    uniform float scale, mixing, gather, time, dpr, grain;
    varying float glow; varying float tint;
    float ease(float t) { t = clamp(t, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
    void main() {
      float m = ease((mixing - seed.x * 0.35) / 0.65);
      vec2 path = b.xy - a.xy;
      vec2 p = mix(a.xy, b.xy, m) - 0.5;
      p += vec2(-path.y, path.x) * sin(m * 3.1416) * (seed.y - 0.5) * 0.35;
      p += (seed.zw - 0.5) * 2.4 * (1.0 - ease((gather - seed.x * 0.35) / 0.65));
      vec2 px = origin + p * scale;
      px += vec2(cos(time * 0.6 + seed.y * 6.28), sin(time * 0.8 + seed.z * 6.28)) * 1.4;
      vec2 away = px - pointer.xy;
      float d = length(away) + 0.001;
      px += away / d * pow(max(0.0, 1.0 - d / 120.0), 2.0) * 34.0 * pointer.z;
      gl_Position = vec4(px / size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
      glow = mix(a.z, b.z, m);
      tint = seed.w;
      gl_PointSize = (1.5 + glow * 2.1) * dpr * grain;
    }`;
  const FRAGMENT = `
    precision mediump float; varying float glow; varying float tint;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float alpha = smoothstep(1.0, 0.25, d) * (0.3 + glow * 0.7);
      vec3 colour = mix(vec3(0.18, 0.64, 1.0), vec3(0.62, 0.9, 1.0), glow * 0.75 + tint * 0.25);
      gl_FragColor = vec4(colour * alpha, alpha);
    }`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const uniform = {};
  ["size", "origin", "pointer", "scale", "mixing", "gather", "time", "dpr", "grain"].forEach(
    (name) => (uniform[name] = gl.getUniformLocation(program, name))
  );
  const slot = (name) => {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    return at;
  };
  const slotA = slot("a");
  const slotB = slot("b");
  const slotSeed = slot("seed");

  let count = 0;
  let points = null;
  let width = 0;
  let height = 0;
  let clock = 0; // ms of animation actually shown
  let last = 0;
  let raf = 0;
  let onScreen = true;
  const pointer = { x: 0, y: 0, on: 0, want: 0 };

  function aim(from, to) {
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.vertexAttribPointer(slotA, 3, gl.UNSIGNED_BYTE, true, 3, from * count * 3);
    gl.vertexAttribPointer(slotB, 3, gl.UNSIGNED_BYTE, true, 3, to * count * 3);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniform.size, width, height);
    gl.uniform1f(uniform.dpr, dpr);
    if (wide.matches) {
      gl.uniform2f(uniform.origin, width * 0.73, height * 0.48);
      gl.uniform1f(uniform.scale, Math.min(width * 0.44, height * 0.86));
      gl.uniform1f(uniform.grain, 1.4);
    } else {
      gl.uniform2f(uniform.origin, width * 0.5, height * 0.5);
      gl.uniform1f(uniform.scale, Math.min(width * 0.84, height * 0.94));
      gl.uniform1f(uniform.grain, 1);
    }
  }

  function draw() {
    const beat = HOLD_MS + MORPH_MS;
    const t = still.matches ? Infinity : clock - GATHER_MS;
    const leg = Math.min(SHAPES - 1, Math.max(0, Math.floor(t / beat)));
    aim(leg, Math.min(SHAPES - 1, leg + 1));
    gl.uniform1f(uniform.mixing, leg === SHAPES - 1 ? 0 : (t - leg * beat - HOLD_MS) / MORPH_MS);
    gl.uniform1f(uniform.gather, still.matches ? 1 : clock / GATHER_MS);
    gl.uniform1f(uniform.time, still.matches ? 0 : clock / 1000);
    pointer.on += (pointer.want - pointer.on) * 0.12;
    gl.uniform3f(uniform.pointer, pointer.x, pointer.y, pointer.on);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < FRAME_MS * 0.8) return;
    clock += Math.min(50, now - last);
    last = now;
    draw();
  }
  function update() {
    const run = onScreen && !document.hidden && !still.matches;
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (still.matches) draw();
  }

  function move(event) {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.want = 1;
  }
  canvas.addEventListener("pointermove", move, { passive: true });
  canvas.addEventListener("pointerdown", move, { passive: true });
  ["pointerleave", "pointerup", "pointercancel"].forEach((type) =>
    canvas.addEventListener(type, () => (pointer.want = 0))
  );

  fetch(wide.matches ? "assets/hero/points.bin" : "assets/hero/points-small.bin")
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject()))
    .then((data) => {
      count = data.byteLength / 3 / SHAPES;
      points = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

      const seeds = new Float32Array(count * 4).map(Math.random);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
      gl.vertexAttribPointer(slotSeed, 4, gl.FLOAT, false, 0, 0);

      resize();
      new ResizeObserver(() => {
        resize();
        draw();
      }).observe(canvas);
      new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        update();
      }).observe(canvas);
      document.addEventListener("visibilitychange", update);
      still.addEventListener("change", update);
      update();
    })
    .catch(() => {});
})();
