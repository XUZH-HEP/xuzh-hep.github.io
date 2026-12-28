/* Live sidebar artwork: a starry sky in curved space.

   Lines: the upper half-plane model of hyperbolic space, with the conformal
   boundary z = 0 along the edge that touches the page. They are the {5,4} tiling
   by right-angled pentagons, the tiling of the holographic pentagon code.

   Gas: scale-invariant sums of modes (1 + kz) exp(-kz) cos(kx + phase), as for a
   massless field in Euclidean AdS4 or inflationary fluctuations in de Sitter.

   Stars: carried along by the expansion. They move apart but do not grow, and
   new ones fade in.

   The motion is the dilation (x, z) -> (cx, cz), a symmetry of both spaces. The
   tiling repeats exactly after two pentagon sides, so it can stretch forever.

   Without WebGL, or with reduced motion, the still images in assets/bulk are
   shown. To redraw them after a change, open the site, run saveStills() in the
   browser console and move the two downloaded files to assets/bulk. */
(function () {
  var SECONDS_PER_CYCLE = 150; // time to stretch by two pentagon sides; larger is calmer
  var FRAME = 1000 / 30;
  var STILL_AT = 4000; // the moment shown in the still images, in seconds

  var canvas = document.getElementById("bulk");
  var button = document.getElementById("bulk-toggle");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var gl = canvas.getContext("webgl", { antialias: false, alpha: true, powerPreference: "low-power" });
  if (!gl) return;

  var SIDE = 2 * Math.acosh(Math.cos(Math.PI / 5) / Math.sin(Math.PI / 4));
  var R2 = Math.exp(SIDE);
  var RA = (R2 - 1) / Math.SQRT2;
  var CA = Math.sqrt(R2 + RA * RA);
  var CZ = Math.sin(Math.PI / 5) / Math.cos(Math.PI / 4);
  var MODES = 26;
  var STEP = 0.25;
  var LAYERS = 6; // of stars
  var LAYER_STEP = 0.42;
  var CLOUD_CELLS = 12;

  function f(v) {
    return v.toFixed(7);
  }

  var vertex = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";
  var fragment = `
precision highp float;
uniform vec2 size;
uniform float ratio, scale, shift, stretch, drift, clock;
uniform bool wide;
uniform float phase[${MODES}], phase2[${MODES}], layer[${LAYERS}];

const float R2 = ${f(R2)}, CA = ${f(CA)}, RA = ${f(RA)}, CB = ${f(CA / R2)}, RB = ${f(RA / R2)};

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Smooth noise that repeats after "period" cells in x.
float noise(vec2 p, float period) {
  vec2 i = floor(p), t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  float a = mod(i.x, period), b = mod(i.x + 1.0, period);
  return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), t.x), mix(hash(vec2(a, i.y + 1.0)), hash(vec2(b, i.y + 1.0)), t.x), t.y);
}

float clouds(vec2 p) {
  float sum = 0.0, weight = 0.5, period = ${f(CLOUD_CELLS)};
  for (int i = 0; i < 5; i++) {
    sum += weight * noise(p + 17.0, period);
    p *= 2.0;
    period *= 2.0;
    weight *= 0.5;
  }
  return sum;
}

// Each layer is a grid with at most one star per cell. The grids expand and the
// stars do not: they are carried apart while new ones fade in between them.
vec3 stars(vec2 w, float crowd) {
  vec3 sum = vec3(0.0);
  for (int j = 0; j < ${LAYERS}; j++) {
    float age = float(j) + drift;
    float cell = 11.0 * exp(age * ${f(LAYER_STEP)});
    vec2 g = w / cell, id = floor(g), key = id + 100.0 + layer[j] * vec2(37.0, 17.0);
    vec2 at = 0.22 + 0.56 * vec2(hash(key), hash(key + 51.7));
    float d = length(g - id - at) * cell;
    float rank = hash(key + 7.3), warmth = hash(key + 91.1);
    float bright = pow(hash(key + 23.9), 9.0);
    float fade = sin(3.14159265 * age / ${f(LAYERS)});
    float here = step(rank, 0.3 + 0.7 * crowd) * fade * fade;
    float r = 0.5 + 0.7 * bright;
    float light = (0.26 + 1.7 * bright) * exp(-d * d / (2.0 * r * r)) + 0.45 * bright * exp(-d / 2.8);
    light *= 0.88 + 0.12 * sin(clock * (0.5 + warmth) + 6.2831853 * rank);
    vec3 tint = warmth < 0.72 ? mix(vec3(0.72, 0.83, 1.0), vec3(1.0), warmth / 0.72) : mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.76, 0.55), (warmth - 0.72) / 0.28);
    sum += here * light * tint;
  }
  return sum;
}

float side(vec2 w, float c, float r2) {
  vec2 d = vec2(w.x - c, w.y);
  return abs(dot(d, d) - r2) / (2.0 * sqrt(r2) * w.y);
}

void main() {
  vec2 q = gl_FragCoord.xy / ratio;
  vec2 w = wide ? vec2(q.x - 0.68 * size.x, q.y) : vec2(0.6 * size.y - q.y, size.x - q.x);
  float z = w.y;

  // Two independent sets of modes: one sets the brightness, the other the hue.
  float field = 0.0, hue = 0.0;
  for (int n = 0; n < ${MODES}; n++) {
    float u = float(n) + shift, k = 0.6 * exp(-u * ${f(STEP)});
    float amp = sin(3.14159265 * u / ${f(MODES)}) * (1.0 + k * z) * exp(-k * z);
    field += amp * cos(k * w.x + phase[n]);
    hue += amp * cos(k * w.x + phase2[n]);
  }

  // The Milky Way runs along a ray from the boundary, which a dilation maps to itself.
  float angle = atan(w.x, z), depth = log(length(w)) - stretch;
  float dust = clouds(vec2(depth, angle) * ${f(CLOUD_CELLS / (8 * SIDE))});
  float across = (angle - 0.62 + 0.9 * (dust - 0.48)) / 0.3;
  float band = exp(-across * across);
  float lanes = smoothstep(0.34, 0.62, clouds(vec2(depth, angle) * ${f((2 * CLOUD_CELLS) / (8 * SIDE))} + 5.0));

  vec3 cool = vec3(0.10, 0.42, 0.55), violet = vec3(0.36, 0.27, 0.66), rose = vec3(0.80, 0.38, 0.46);
  float h = clamp(0.5 + 0.17 * hue, 0.0, 1.0);
  vec3 gas = h < 0.5 ? mix(cool, violet, h * 2.0) : mix(violet, rose, h * 2.0 - 1.0);
  float glow = smoothstep(-1.6, 4.6, field) * (0.45 + 1.1 * dust);
  vec3 c = vec3(0.012, 0.024, 0.062) + gas * (0.04 + 0.8 * glow * glow + 0.22 * glow);
  c += band * (0.12 + 0.88 * lanes) * mix(vec3(0.10, 0.15, 0.30), vec3(0.42, 0.27, 0.27), smoothstep(0.35, 0.7, dust));

  vec2 p = w / scale;
  p /= exp(${f(2 * SIDE)} * floor(log(length(p)) / ${f(2 * SIDE)} + 0.5));
  for (int i = 0; i < 22; i++) {
    bool moved = false;
    float d2;
    if (p.x < 0.0) { p.x = -p.x; moved = true; }
    d2 = dot(p, p);
    if (d2 > R2) { p *= R2 / d2; moved = true; }
    else if (d2 < 1.0 / R2) { p *= 1.0 / (R2 * d2); moved = true; }
    vec2 a = vec2(p.x - CA, p.y);
    d2 = dot(a, a);
    if (d2 < RA * RA) { a *= RA * RA / d2; p = vec2(a.x + CA, a.y); moved = true; }
    vec2 b = vec2(p.x - CB, p.y);
    d2 = dot(b, b);
    if (d2 < RB * RB) { b *= RB * RB / d2; p = vec2(b.x + CB, b.y); moved = true; }
    if (!moved) break;
  }
  float s = min(min(abs(p.x) / p.y, min(side(p, 0.0, R2), side(p, 0.0, 1.0 / R2))), min(side(p, CA, RA * RA), side(p, CB, RB * RB)));
  float edge = log(s + sqrt(s * s + 1.0)) * z; // distance to the nearest line in pixels
  float line = clamp(1.05 - edge, 0.0, 1.0) * clamp(z / 5.0, 0.0, 1.0);
  c += line * vec3(0.20, 0.31, 0.38);

  c += stars(w, clamp(0.3 + 0.9 * band * lanes + 0.25 * glow, 0.0, 1.0)) * clamp(z / 3.0, 0.0, 1.0);
  gl_FragColor = vec4(1.0 - exp(-1.35 * c), 1.0);
}`;

  var program = gl.createProgram();
  [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ].forEach(function (part) {
    var shader = gl.createShader(part[0]);
    gl.shaderSource(shader, part[1]);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return; // keep the still image
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  var at = {};
  ["size", "ratio", "scale", "shift", "stretch", "drift", "clock", "wide", "phase", "phase2", "layer"].forEach(function (name) {
    at[name] = gl.getUniformLocation(program, name);
  });

  // A fixed pseudo-random phase for each mode, so every visit shows the same history.
  function phaseOf(m) {
    var s = Math.sin(m * 127.1 + 11.7) * 43758.5453;
    return 2 * Math.PI * (s - Math.floor(s));
  }

  var width, height, ratio;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw(seconds) {
    var stretch = ((seconds / SECONDS_PER_CYCLE) * 2 * SIDE) % 1e6;
    var steps = stretch / STEP;
    var whole = Math.floor(steps);
    var phases = [];
    var phases2 = [];
    for (var n = 0; n < MODES; n++) {
      phases.push(phaseOf((n - whole) % 9973));
      phases2.push(phaseOf(((n - whole) % 9973) + 20011));
    }
    var spread = stretch / LAYER_STEP;
    var layers = [];
    for (var j = 0; j < LAYERS; j++) layers.push((((j - Math.floor(spread)) % 89) + 89) % 89);
    var wide = width > height || window.matchMedia("(max-width: 899px)").matches;
    gl.uniform2f(at.size, width, height);
    gl.uniform1f(at.ratio, ratio);
    gl.uniform1i(at.wide, wide ? 1 : 0);
    gl.uniform1f(at.scale, (wide ? 0.55 * height : 0.3 * width) * Math.exp(stretch % (2 * SIDE)));
    gl.uniform1f(at.shift, steps - whole);
    gl.uniform1f(at.stretch, stretch % (8 * SIDE));
    gl.uniform1f(at.drift, spread - Math.floor(spread));
    gl.uniform1f(at.clock, seconds % 3600);
    gl.uniform1fv(at.phase, phases);
    gl.uniform1fv(at.phase2, phases2);
    gl.uniform1fv(at.layer, layers);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // The clock is shared by all pages, so the picture does not jump on navigation.
  var store = window.sessionStorage;
  function read(key) {
    try {
      return store.getItem(key);
    } catch (e) {
      return null;
    }
  }
  function write(key, value) {
    try {
      store.setItem(key, value);
    } catch (e) {
      /* private mode: the picture just restarts */
    }
  }
  var pausedAt = read("bulk-paused");
  var offset = parseFloat(read("bulk-offset")) || 0;
  function now() {
    return (Date.now() / 1000) % 1e7;
  }

  var last = 0;
  var previous = 0;
  var slow = 0;
  function loop(time) {
    if (pausedAt !== null) return;
    // On a computer that cannot keep up, stop moving instead of slowing the page.
    var gap = time - previous;
    previous = time;
    slow = gap > 50 && gap < 1000 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40) {
      pausedAt = String(now() - offset);
      if (button) label();
      return;
    }
    if (time - last >= FRAME - 2) {
      last = time;
      draw(now() - offset);
    }
    window.requestAnimationFrame(loop);
  }

  function label() {
    var text = pausedAt === null ? "Pause the background" : "Play the background";
    button.setAttribute("aria-label", text);
    button.title = text;
    button.firstElementChild.className = "fa-solid " + (pausedAt === null ? "fa-pause" : "fa-play");
  }

  resize();
  draw(pausedAt === null ? now() - offset : parseFloat(pausedAt));
  window.requestAnimationFrame(loop);
  new ResizeObserver(function () {
    resize();
    draw(pausedAt === null ? now() - offset : parseFloat(pausedAt));
  }).observe(canvas);

  window.saveStills = function () {
    [
      ["bulk-tall", 420, 1100],
      ["bulk-wide", 1000, 330],
    ].forEach(function (still) {
      width = still[1];
      height = still[2];
      ratio = 1.5;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw(STILL_AT);
      var link = document.createElement("a");
      link.download = still[0] + ".jpg";
      link.href = canvas.toDataURL("image/jpeg", 0.86);
      link.click();
    });
    resize();
  };

  if (button) {
    button.hidden = false;
    label();
    button.addEventListener("click", function () {
      if (pausedAt === null) {
        pausedAt = String(now() - offset);
        write("bulk-paused", pausedAt);
      } else {
        offset = now() - parseFloat(pausedAt);
        pausedAt = null;
        write("bulk-offset", String(offset));
        try {
          store.removeItem("bulk-paused");
        } catch (e) {
          /* nothing stored */
        }
        window.requestAnimationFrame(loop);
      }
      label();
    });
  }
})();
