/* Live sidebar artwork: a starry sky in curved space.

   Grid: the upper half-plane model of hyperbolic space, with the conformal
   boundary z = 0 along the edge that touches the page. The arcs are geodesics.
   They cut the space into right-angled pentagons, as in the {5,4} tiling of the
   holographic pentagon code, but random ones of different shapes. They fluctuate
   while they are small and freeze when they are stretched to the size of the
   view, and all crossings stay at right angles.

   Gas: scale-invariant sums of modes (1 + kz) exp(-kz) cos(kx + phase), as for a
   massless field in Euclidean AdS4 or inflationary fluctuations in de Sitter.

   Stars: carried along by the expansion. They move apart but do not grow, and
   new ones fade in.

   The motion is the dilation (x, z) -> (cx, cz), a symmetry of both spaces. Old
   arcs are inflated out of view while new random ones appear at the boundary.

   Without WebGL, or with reduced motion, the still images in assets/bulk are
   shown. To redraw them after a change, open the site, run saveStills() in the
   browser console and move the two downloaded files to assets/bulk. */
(function () {
  var SECONDS_PER_EFOLD = 70; // time to stretch by a factor e; larger is calmer
  var FRAME = 1000 / 30;
  var GAS_SECONDS = 1; // how often the gas is drawn anew
  var ARC_SECONDS = 0.5; // how often the arcs are computed; the GPU moves them in between
  var STILL_AT = 4000; // the moment shown in the still images, in seconds

  var MODES = 26;
  var STEP = 0.25;
  var LAYERS = 6; // of stars
  var LAYER_STEP = 0.42;
  // Each new arc has a range set by the arcs that it meets. These are the parts of
  // it that are used; together at most 1.
  var SPREAD = 0.5; // how irregular the grid is
  var WOBBLE = 0.5; // how much it fluctuates in time
  var CAP = 3; // sides are at most this many times longer or shorter than in a regular grid
  var SMALLEST = 2.5; // height in pixels at which arcs appear
  var CLOUD_CELLS = 12;
  var CLOUD_PERIOD = 8.5; // e-folds after which the clouds repeat

  function f(v) {
    return v.toFixed(7);
  }

  var vertex = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";
  var common = `
precision highp float;
uniform vec2 size;
uniform float ratio;
uniform bool wide;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// From the canvas to the half-plane.
vec2 place() {
  vec2 q = gl_FragCoord.xy / ratio;
  return wide ? vec2(q.x - 0.68 * size.x, q.y) : vec2(0.6 * size.y - q.y, size.x - q.x);
}
`;

  // The gas and the Milky Way take most of the work. A dilation maps them to
  // themselves, so they are drawn once in a while into a texture, which is stretched
  // in between. The last channel says how crowded the stars are.
  var gasFragment = `${common}
uniform float shift, stretch;
uniform float phase[${MODES}], phase2[${MODES}];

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

void main() {
  vec2 w = place();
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
  float dust = clouds(vec2(depth, angle) * ${f(CLOUD_CELLS / CLOUD_PERIOD)});
  float across = (angle - 0.62 + 0.9 * (dust - 0.48)) / 0.3;
  float band = exp(-across * across);
  float lanes = smoothstep(0.34, 0.62, clouds(vec2(depth, angle) * ${f((2 * CLOUD_CELLS) / CLOUD_PERIOD)} + 5.0));

  vec3 cool = vec3(0.10, 0.42, 0.55), violet = vec3(0.36, 0.27, 0.66), rose = vec3(0.80, 0.38, 0.46);
  float h = clamp(0.5 + 0.17 * hue, 0.0, 1.0);
  vec3 gas = h < 0.5 ? mix(cool, violet, h * 2.0) : mix(violet, rose, h * 2.0 - 1.0);
  float glow = smoothstep(-1.6, 4.6, field) * (0.45 + 1.1 * dust);
  vec3 c = vec3(0.012, 0.024, 0.062) + gas * (0.04 + 0.8 * glow * glow + 0.22 * glow);
  c += band * (0.12 + 0.88 * lanes) * mix(vec3(0.10, 0.15, 0.30), vec3(0.42, 0.27, 0.27), smoothstep(0.35, 0.7, dust));

  gl_FragColor = vec4(1.0 - exp(-1.35 * c), clamp(0.3 + 0.9 * band * lanes + 0.25 * glow, 0.0, 1.0));
}`;

  var fragment = `${common}
uniform float clock;
uniform vec3 layer[${LAYERS}]; // number, cell size and brightness
uniform sampler2D gas;
uniform vec2 pixel;
uniform float zoom; // since the gas was drawn

// Each layer is a grid with at most one star per cell. The grids expand and the
// stars do not: they are carried apart while new ones fade in between them.
vec3 stars(vec2 w, float crowd) {
  vec3 sum = vec3(0.0);
  for (int j = 0; j < ${LAYERS}; j++) {
    float cell = layer[j].y;
    vec2 g = w / cell, id = floor(g), key = id + 100.0 + layer[j].x * vec2(37.0, 17.0);
    vec2 at = 0.22 + 0.56 * vec2(hash(key), hash(key + 51.7));
    float d = length(g - id - at) * cell;
    if (d > 18.0) continue;
    float rank = hash(key + 7.3);
    if (rank > 0.3 + 0.7 * crowd) continue;
    float warmth = hash(key + 91.1);
    float bright = pow(hash(key + 23.9), 9.0);
    float r = 0.5 + 0.7 * bright;
    float light = (0.26 + 1.7 * bright) * exp(-d * d / (2.0 * r * r)) + 0.45 * bright * exp(-d / 2.8);
    light *= 0.88 + 0.12 * sin(clock * (0.5 + warmth) + 6.2831853 * rank);
    vec3 tint = warmth < 0.72 ? mix(vec3(0.72, 0.83, 1.0), vec3(1.0), warmth / 0.72) : mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.76, 0.55), (warmth - 0.72) / 0.28);
    sum += layer[j].z * light * tint;
  }
  return sum;
}

void main() {
  vec2 w = place(), v = w / zoom;
  vec2 q = wide ? vec2(v.x + 0.68 * size.x, v.y) : vec2(size.x - v.y, 0.6 * size.y - v.x);
  vec4 back = texture2D(gas, q * ratio * pixel);
  vec3 c = stars(w, back.a) * clamp(w.y / 3.0, 0.0, 1.0);
  gl_FragColor = vec4(1.0 - (1.0 - back.rgb) * exp(-1.35 * c), 1.0);
}`;

  // Each arc comes with its two ends, now and ARC_SECONDS later. The dilation in
  // between is applied to them exactly, and the arc is the geodesic through them,
  // drawn as a thin piece of a ring.
  var SEGMENTS = 24;
  var arcVertex = `
precision highp float;
attribute vec2 along;
attribute vec4 from, to;
uniform vec2 size;
uniform bool wide;
uniform float between, zoom;
varying vec2 w;
varying vec3 ring;
varying float light;
void main() {
  vec4 ends = mix(from, to, between) * zoom;
  vec2 a = ends.xy, b = ends.zw, chord = b - a;
  float len = length(chord);
  vec2 ahead = chord / len, left = vec2(-ahead.y, ahead.x);
  // The centre is on the boundary, which gives the curvature. Almost straight ones
  // get a radius of 100000 pixels.
  float s = chord.x * chord.x + b.y * b.y - a.y * a.y;
  float bend = 2.0 * chord.x / sqrt(4.0 * chord.x * chord.x * a.y * a.y + s * s);
  if (abs(bend) < 0.00001) bend = bend < 0.0 ? -0.00001 : 0.00001;
  float radius = 1.0 / bend, turn = asin(clamp(0.5 * bend * len, -1.0, 1.0));
  vec2 centre = 0.5 * (a + b) - left * radius * cos(turn);
  float angle = turn * (2.0 * along.x - 1.0), step = 2.0 * turn / ${f(SEGMENTS)};
  float r = radius + along.y * (1.6 + 0.15 * step * step * abs(radius));
  w = centre + r * (left * cos(angle) + ahead * sin(angle));
  ring = vec3(centre, abs(radius));
  light = clamp((max(a.y, b.y) - ${f(SMALLEST)}) / 6.0, 0.0, 1.0);
  vec2 q = wide ? vec2(w.x + 0.68 * size.x, w.y) : vec2(size.x - w.y, 0.6 * size.y - w.x);
  gl_Position = light > 0.0 ? vec4(2.0 * q / size - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
  var arcFragment = `
precision highp float;
varying vec2 w;
varying vec3 ring;
varying float light;
void main() {
  float edge = abs(length(w - ring.xy) - ring.z);
  float line = light * clamp(1.05 - edge, 0.0, 1.0) * clamp(w.y / 5.0, 0.0, 1.0);
  gl_FragColor = vec4(1.0 - exp(-1.35 * line * vec3(0.20, 0.31, 0.38)), 0.0);
}`;

  /* The grid. A right-angled pentagon has two free parameters, and its sides obey
       sinh a sinh b = cosh d   (a and b meet, d is opposite)
       cosh d = coth e coth f   (e and f are the neighbours of d).
     Pentagons are added in layers around a first one. Every pentagon on an edge
     has one free parameter, shared with its neighbour if they touch; those at a
     corner are then fixed. Geodesics continue straight through all crossings.

     An edge is { M, half, cosh, log, side, height, key, copy }: M is the isometry
     that takes the upward direction at the point i to the start of the edge, half is
     exp(length / 2), log is log(cosh(length)), side is log(coth(length)), and key
     seeds the random numbers. A layer lists the edges of its outer boundary and the
     joints after them: 1 at a corner, 2 where the boundary runs straight on, 0
     where the list is cut. */
  var REGULAR = Math.log((1 + Math.sqrt(5)) / 2); // log(cosh(side)) of the regular pentagon
  var FROZEN = 500; // height in pixels above which arcs stop fluctuating
  var LONGEST = 36000; // seconds of history that a new page repeats
  // The cap on the sides, with what is needed of it.
  function bound(length) {
    var cosh = Math.cosh(length);
    return { cosh: cosh, square: cosh * cosh, log: -Math.log(Math.tanh(length)) };
  }
  var SIDE = Math.acosh((1 + Math.sqrt(5)) / 2); // of the regular pentagon
  var LONG = bound(CAP * SIDE);
  var SHORT = bound(SIDE / CAP);

  var HISTORY = 1500; // seconds before the first view at which the grid starts
  var MARGIN = 6; // edges kept beside the visible ones, which depend on them

  function times(A, B) {
    return [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]];
  }
  // Move forward by a length given as exp(length / 2), then turn by 90 degrees.
  function forward(M, half) {
    return [M[0] * half, M[1] / half, M[2] * half, M[3] / half];
  }
  function turnLeft(M) {
    var s = Math.SQRT1_2;
    return [(M[0] - M[1]) * s, (M[0] + M[1]) * s, (M[2] - M[3]) * s, (M[2] + M[3]) * s];
  }
  function turnRight(M) {
    var s = Math.SQRT1_2;
    return [(M[0] + M[1]) * s, (M[1] - M[0]) * s, (M[2] + M[3]) * s, (M[3] - M[2]) * s];
  }
  function heightOf(M) {
    return 1 / (M[2] * M[2] + M[3] * M[3]);
  }
  function pointOf(M) {
    var y = heightOf(M);
    return [(M[0] * M[2] + M[1] * M[3]) * y, y];
  }

  // Random numbers: a new key from an old one, and a number from -1 to 1.
  function mix(key, n) {
    var h = Math.imul(key ^ (n * 0x9e3779b1), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 13), 0x297a2d39);
    return h ^ (h >>> 16);
  }
  function random(key, n) {
    return mix(mix(key, n), 77) / 2147483648;
  }

  function edge(M, cosh, key, copy) {
    var half = Math.sqrt(cosh + Math.sqrt(cosh * cosh - 1));
    return { M: M, half: half, cosh: cosh, log: Math.log(cosh), side: -Math.log(1 - 1 / (cosh * cosh)) / 2, height: Math.max(heightOf(M), heightOf(forward(M, half))), key: key, copy: copy };
  }

  /* What a new arc may do follows from the arcs that it meets. Sides are measured by
     u = log(coth(length)), so that the two new sides on an edge have a fixed sum.
     Mirroring the grid in its boundary always gives a next layer, and all of its
     sides are copies of older ones. So if the grid is within the cap, there is a
     choice that keeps it there. Each free parameter gets a range around this mirror
     value in which nothing can break the cap, whatever the other ones do. */
  function dual(u) {
    return -Math.log(-Math.expm1(-2 * u)) / 2;
  }
  // Two new sides u and v meet at a corner. For a given u, all sides of the pentagon
  // there are within the cap if v is between beside(u, LONG) and beside(u, SHORT).
  function beside(u, cap) {
    var opposite = Math.log1p(1 / (cap.square * Math.expm1(2 * u))) / 2;
    var pick = cap === SHORT ? Math.min : Math.max;
    var other = cap === SHORT ? LONG : SHORT;
    return pick(opposite, dual(u) - other.log, dual(u + other.log));
  }
  [LONG, SHORT].forEach(function (cap) {
    var low = 0.001;
    var high = 1;
    for (var i = 0; i < 60; i++) {
      var middle = (low + high) / 2;
      if (beside(middle, cap) > middle) low = middle;
      else high = middle;
    }
    cap.even = low; // both sides equal
  });
  // Limits for the two sides at a corner that allow all combinations. A random share
  // decides which one gets more room. Both mirror values stay allowed.
  function share(u, v, cap, chance) {
    var way = cap === SHORT ? 1 : -1;
    var a = cap.even * Math.exp(0.4 * chance);
    if (way * (u - a) > 0) a = u;
    var b = beside(a, cap);
    return way * (v - b) > 0 ? [beside(v, cap), v] : [a, b];
  }

  function makeGrid(start) {
    var layer, lines, last, view;
    var zero = start; // the moment at which the scale is 1

    function reset() {
      var cosh = Math.exp(REGULAR);
      var key = mix(Math.floor(start * 10) | 0, 5);
      var turn = 0.35;
      var M = [Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn)];
      M = times([Math.sqrt(260), 30 / Math.sqrt(260), 0, 1 / Math.sqrt(260)], M);
      var sides = [];
      lines = [];
      for (var i = 0; i < 5; i++) {
        sides.push(edge(M, cosh, mix(key, i), false));
        lines.push([M, sides[i].half]);
        M = turnLeft(forward(M, sides[i].half));
      }
      // The boundary is a closed loop: copies stand in for the missing neighbours.
      layer = { edges: [], joints: [] };
      for (var k = -MARGIN; k < 5 + MARGIN; k++) {
        var side = sides[(k + 5 * MARGIN) % 5];
        layer.edges.push(k < 0 || k > 4 ? edge(side.M, side.cosh, side.key, true) : side);
        layer.joints.push(k < 4 + MARGIN ? 1 : 0);
      }
      zero = start;
    }

    // Can the pentagons beyond this edge be seen?
    function matters(e, scale) {
      if (e.copy || e.height * scale < SMALLEST) return false;
      var to = (e.M[0] / e.M[2]) * scale;
      var from = (e.M[1] / e.M[3]) * scale;
      if (to > from) return from < view.right && to > view.left;
      var middle = (from + to) / 2;
      return !(Math.hypot(Math.max(view.right - middle, middle - view.left), view.top) < (from - to) / 2);
    }

    // Which edges are needed at one of two moments.
    function needed(old, scale, later) {
      var n = old.edges.length;
      var keep = new Uint8Array(n);
      for (var i = 0; i < n; i++) {
        if (!matters(old.edges[i], scale) && !matters(old.edges[i], later)) continue;
        keep[i] = 1;
        for (var a = i - 1; a >= i - MARGIN && a >= 0 && old.joints[a]; a--) keep[a] = 1;
        for (var b = i; b < i + MARGIN && old.joints[b]; b++) keep[b + 1] = 1;
      }
      return keep;
    }
    function select(old, keep) {
      var n = old.edges.length;
      var chosen = { edges: [], joints: [] };
      for (var j = 0; j < n; j++) {
        if (!keep[j]) continue;
        chosen.edges.push(old.edges[j]);
        chosen.joints.push(keep[j + 1] ? old.joints[j] : 0);
      }
      return chosen;
    }

    // A random number between -1 and 1 for one free parameter. It fluctuates in
    // time until the arcs are large.
    function noise(edges, from, to, scale, seconds) {
      var height = 0;
      for (var i = from; i <= to; i++) height = Math.max(height, edges[i].height);
      var key = edges[from + 1].key;
      var alive = Math.min(1, Math.max(0, Math.log(FROZEN / (height * scale)) / 1.2));
      var value = SPREAD * random(key, 1);
      if (alive) value += WOBBLE * alive * alive * (3 - 2 * alive) * Math.sin(seconds * (0.2 + 0.08 * random(key, 2)) + 3.2 * random(key, 3));
      return value;
    }

    // From the usual value towards one of the limits.
    function choose(low, high, usual, value) {
      usual = Math.min(high, Math.max(low, usual));
      return usual + value * (value > 0 ? high - usual : usual - low);
    }

    // Adds a layer of pentagons and lists their new edges in "drawn".
    function grow(old, scale, seconds, drawn) {
      var edges = old.edges;
      var joints = old.joints;
      var n = edges.length;
      var left = new Float64Array(n).fill(NaN); // log(coth) of the sides at the start
      var right = new Float64Array(n).fill(NaN); // and at the end of each edge
      var i;

      // Limits of the side at the start of each edge, from the pentagon on it. The
      // side at the end is log minus this one.
      var low = new Float64Array(n);
      var high = new Float64Array(n);
      for (i = 0; i < n; i++) {
        var square = edges[i].cosh * edges[i].cosh - 1;
        var from = Math.max(LONG.log, Math.log1p(square / LONG.square) / 2);
        var to = Math.min(SHORT.log, Math.log1p(square / SHORT.square) / 2);
        low[i] = Math.max(from, edges[i].log - to);
        high[i] = Math.min(to, edges[i].log - from);
      }
      // And from the pentagons at the corners. The mirror values there are the
      // lengths of the two edges.
      for (i = 0; i < n - 1; i++) {
        if (joints[i] !== 1) continue;
        var most = share(edges[i + 1].side, edges[i].side, SHORT, random(edges[i].key, 4));
        var least = share(edges[i + 1].side, edges[i].side, LONG, random(edges[i].key, 5));
        low[i] = Math.max(low[i], edges[i].log - most[0]);
        high[i] = Math.min(high[i], edges[i].log - least[0]);
        low[i + 1] = Math.max(low[i + 1], least[1]);
        high[i + 1] = Math.min(high[i + 1], most[1]);
      }

      for (i = 1; i < n - 1; i++) {
        var sum = edges[i].log;
        if (joints[i - 1] === 1 && joints[i] === 1) {
          left[i] = choose(low[i], high[i], sum / 2, noise(edges, i - 1, i + 1, scale, seconds));
          right[i] = sum - left[i];
        }
        // A side shared by two pentagons.
        if (joints[i] !== 2 || joints[i - 1] !== 1 || joints[i + 1] !== 1) continue;
        var after = edges[i + 1].log;
        var shared = choose(Math.max(low[i + 1], sum - high[i]), Math.min(high[i + 1], sum - low[i]), 0.3 * (sum + after) - 0.1 * REGULAR, noise(edges, i - 1, i + 2, scale, seconds));
        right[i] = left[i + 1] = shared;
        left[i] = sum - shared;
        right[i + 1] = after - shared;
      }

      var next = { edges: [], joints: [] };
      function add(M, cosh, key, copy, joint) {
        var made = edge(M, cosh, key, copy);
        next.edges.push(made);
        next.joints.push(joint);
        if (!copy) drawn.push([M, made.half]);
        return forward(M, made.half);
      }
      for (i = 0; i < n; i++) {
        if (!(left[i] > 0 && right[i] > 0)) continue;
        var e = edges[i];
        var ta = Math.exp(-left[i]); // tanh of the two sides
        var tb = Math.exp(-right[i]);
        var ca = 1 / Math.sqrt(1 - ta * ta);
        var cb = 1 / Math.sqrt(1 - tb * tb);
        var sinh = Math.sqrt(e.cosh * e.cosh - 1);
        var up = turnRight(e.M);
        if (!e.copy && joints[i - 1] !== 2) drawn.push([up, Math.sqrt(ca * (1 + ta))]);
        var M = turnLeft(forward(up, Math.sqrt(ca * (1 + ta))));
        var beyond = i + 1 < n && left[i + 1] > 0 && right[i + 1] > 0 && joints[i] ? 2 : 0;
        M = turnLeft(add(M, sinh * tb * cb, mix(e.key, 1), e.copy, 1));
        M = add(M, sinh * ta * ca, mix(e.key, 2), e.copy, beyond);
        if (!e.copy) drawn.push([turnLeft(M), Math.sqrt(cb * (1 + tb))]);
        if (joints[i] !== 1 || !beyond) continue;
        var tc = Math.exp(-left[i + 1]);
        var cc = 1 / Math.sqrt(1 - tc * tc);
        var first = 1 / (cb * tc); // tanh again
        var third = 1 / (cc * tb);
        M = turnLeft(add(M, 1 / Math.sqrt(1 - first * first), mix(e.key, 3), e.copy, 1));
        M = turnLeft(add(M, tb * cb * tc * cc, mix(e.key, 4), e.copy, 1));
        add(M, 1 / Math.sqrt(1 - third * third), mix(e.key, 5), e.copy, 2);
      }
      return next;
    }

    // Keeps the numbers in range on a page that stays open for many hours. By a
    // power of two, as any rounding error would be inflated to a visible size.
    function rescale() {
      var root = Math.pow(2, 300);
      function larger(M) {
        return [M[0] * root, M[1] * root, M[2] / root, M[3] / root];
      }
      layer.edges.forEach(function (e) {
        e.M = larger(e.M);
        e.height *= root * root;
      });
      lines = lines.map(function (line) {
        return [larger(line[0]), line[1]];
      });
      zero += 600 * Math.LN2 * SECONDS_PER_EFOLD;
    }

    // The two ends of an arc, and whether it is in view.
    function ends(line) {
      return pointOf(line[0]).concat(pointOf(forward(line[0], line[1])));
    }
    function inView(e, scale) {
      var tall = Math.max(e[1], e[3]) * scale;
      return tall > SMALLEST && Math.max(e[0], e[2]) * scale + tall > view.left && Math.min(e[0], e[2]) * scale - tall < view.right && Math.min(e[1], e[3]) * scale < view.top;
    }

    // The ends of all arcs in view, in pixels: at the first moment, and at the second
    // one but without the dilation since the first.
    return function (seconds, next, left, right, top) {
      if (!view || seconds < last || seconds - last > LONGEST || left !== view.left || right !== view.right || top !== view.top) {
        view = { left: left, right: right, top: top };
        if (!(seconds >= start && seconds - start <= LONGEST)) start = seconds;
        reset();
      }
      last = seconds;
      if (seconds - zero > 460 * SECONDS_PER_EFOLD) rescale();
      var scale = Math.exp((seconds - zero) / SECONDS_PER_EFOLD);
      var later = Math.exp((next - zero) / SECONDS_PER_EFOLD);

      // Layers that no longer fluctuate are computed once and kept while in view.
      for (;;) {
        layer = select(layer, needed(layer, scale, later));
        var still = layer.edges.length > 0 && layer.edges.every(function (e) {
          return e.height * scale > FROZEN;
        });
        if (!still) break;
        layer = grow(layer, scale, seconds, lines);
      }
      lines = lines.filter(function (line) {
        var e = ends(line);
        return inView(e, scale) || inView(e, later);
      });

      // The others are computed for both moments, with the same choice of edges.
      var after = lines.slice();
      var choices = [];
      var now = layer;
      while (now.edges.length) {
        now = grow(now, later, next, after);
        choices.push(needed(now, scale, later));
        now = select(now, choices[choices.length - 1]);
      }
      var before = lines.slice();
      now = layer;
      choices.forEach(function (keep) {
        now = select(grow(now, scale, seconds, before), keep);
      });

      var list = [];
      before.forEach(function (line, i) {
        var a = ends(line);
        var b = ends(after[i]);
        if (!inView(a, scale) && !inView(b, later)) return;
        for (var k = 0; k < 8; k++) list.push((k < 4 ? a[k] : b[k - 4]) * scale);
      });
      return new Float32Array(list);
    };
  }

  // A fixed pseudo-random phase for each mode, so every visit shows the same history.
  function phaseOf(m) {
    var s = Math.sin(m * 127.1 + 11.7) * 43758.5453;
    return 2 * Math.PI * (s - Math.floor(s));
  }

  // Number, cell size and brightness of each star layer. It keeps its number.
  function starLayers(spread) {
    var list = [];
    for (var j = 0; j < LAYERS; j++) {
      var age = j + spread - Math.floor(spread);
      var fade = Math.sin((Math.PI * age) / LAYERS);
      list.push((((j - Math.floor(spread)) % 89) + 89) % 89, 11 * Math.exp(age * LAYER_STEP), fade * fade);
    }
    return list;
  }

  // The drawing itself, on a canvas in the page or in a worker. Null without WebGL.
  function artwork(canvas) {
    var gl = canvas.getContext("webgl", { antialias: false, alpha: true, powerPreference: "low-power" });
    if (!gl) return null;

    function build(vertexCode, fragmentCode, names) {
      var program = gl.createProgram();
      [
        [gl.VERTEX_SHADER, vertexCode],
        [gl.FRAGMENT_SHADER, fragmentCode],
      ].forEach(function (part) {
        var shader = gl.createShader(part[0]);
        gl.shaderSource(shader, part[1]);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      });
      ["p", "along", "from", "to"].forEach(function (name, place) {
        gl.bindAttribLocation(program, place, name);
      });
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
      var at = { program: program };
      names.forEach(function (name) {
        at[name] = gl.getUniformLocation(program, name);
      });
      return at;
    }

    var many = gl.getExtension("ANGLE_instanced_arrays");
    var at = build(vertex, fragment, ["size", "ratio", "wide", "clock", "layer", "gas", "pixel", "zoom"]);
    var gasAt = build(vertex, gasFragment, ["size", "ratio", "wide", "shift", "stretch", "phase", "phase2"]);
    var arcAt = many && build(arcVertex, arcFragment, ["size", "wide", "between", "zoom"]);
    if (!at || !gasAt || !arcAt) return null;

    // Attributes have the same places in all programs, so they are set up only once.
    function attribute(place, numbers, count, stride, offset) {
      if (numbers) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.STATIC_DRAW);
      }
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, count, gl.FLOAT, false, stride || 0, offset || 0);
      many.vertexAttribDivisorANGLE(place, stride ? 1 : 0); // with a stride: one per arc
    }
    attribute(0, [-1, -1, 3, -1, -1, 3], 2);
    var strip = [];
    for (var t = 0; t <= SEGMENTS; t++) strip.push(t / SEGMENTS, -1, t / SEGMENTS, 1);
    attribute(1, strip, 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); // for the arcs; stays bound
    attribute(2, null, 4, 32, 0);
    attribute(3, null, 4, 32, 16);
    var arcs = { count: 0, moment: null };
    var gas = { texture: gl.createTexture(), target: gl.createFramebuffer(), moment: null };
    gl.bindTexture(gl.TEXTURE_2D, gas.texture);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (name) {
      gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);

    var width, height, wide, grid;
    function size(state) {
      width = state.width;
      height = state.height;
      wide = state.wide;
      canvas.width = Math.round(width * state.ratio);
      canvas.height = Math.round(height * state.ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, gas.target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gas.texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      [at, gasAt, arcAt].forEach(function (to) {
        gl.useProgram(to.program);
        gl.uniform2f(to.size, width, height);
        gl.uniform1i(to.wide, wide ? 1 : 0);
        if (to.ratio) gl.uniform1f(to.ratio, state.ratio);
        if (to.pixel) gl.uniform2f(to.pixel, 1 / canvas.width, 1 / canvas.height);
      });
      grid = makeGrid(state.began);
      gas.moment = null;
      arcs.moment = null;
    }

    function drawGas(seconds) {
      var stretch = (seconds / SECONDS_PER_EFOLD) % 1e6;
      var steps = stretch / STEP;
      var whole = Math.floor(steps);
      var phases = [];
      var phases2 = [];
      for (var n = 0; n < MODES; n++) {
        phases.push(phaseOf((n - whole) % 9973));
        phases2.push(phaseOf(((n - whole) % 9973) + 20011));
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, gas.target);
      gl.useProgram(gasAt.program);
      gl.uniform1f(gasAt.shift, steps - whole);
      gl.uniform1f(gasAt.stretch, stretch % CLOUD_PERIOD);
      gl.uniform1fv(gasAt.phase, phases);
      gl.uniform1fv(gasAt.phase2, phases2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gas.moment = seconds;
    }

    function computeArcs(seconds) {
      var list = grid(seconds, seconds + ARC_SECONDS, wide ? -0.68 * width : -0.4 * height, wide ? 0.32 * width : 0.6 * height, wide ? height : width);
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW);
      arcs.count = list.length / 8;
      arcs.moment = seconds;
    }

    function isOld(thing, seconds, limit) {
      return thing.moment === null || seconds < thing.moment || seconds - thing.moment > limit;
    }

    // Most frames only need these few commands.
    function draw(seconds) {
      gl.disable(gl.BLEND);
      if (isOld(gas, seconds, GAS_SECONDS)) drawGas(seconds);
      if (isOld(arcs, seconds, ARC_SECONDS)) computeArcs(seconds);
      gl.useProgram(at.program);
      gl.uniform1f(at.zoom, Math.exp((seconds - gas.moment) / SECONDS_PER_EFOLD));
      gl.uniform1f(at.clock, seconds % 3600);
      gl.uniform3fv(at.layer, starLayers(((seconds / SECONDS_PER_EFOLD) % 1e6) / LAYER_STEP));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.useProgram(arcAt.program);
      gl.uniform1f(arcAt.between, (seconds - arcs.moment) / ARC_SECONDS);
      gl.uniform1f(arcAt.zoom, Math.exp((seconds - arcs.moment) / SECONDS_PER_EFOLD));
      many.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 2 * (SEGMENTS + 1), arcs.count);
    }

    return {
      size: size,
      draw: draw,
      free: function () {
        var context = gl.getExtension("WEBGL_lose_context");
        if (context) context.loseContext();
      },
    };
  }

  function now() {
    return (Date.now() / 1000) % 1e7;
  }

  // Keeps an artwork moving. The state comes from the page: width, height, ratio of
  // pixels, wide (or tall), began (start of the grid), offset of the clock, pausedAt
  // (or null) and visible.
  function player(canvas, onSlow) {
    var art = artwork(canvas);
    if (!art) return null;
    var state = {};
    var last = 0;
    var previous = 0;
    var slow = 0;
    var running = false;

    function loop(time) {
      // Nothing is drawn while paused or scrolled out of view.
      running = state.pausedAt === null && state.visible;
      if (!running) return;
      // On a device that cannot keep up, stop moving.
      var gap = time - previous;
      previous = time;
      slow = gap > 50 && gap < 1000 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40) {
        slow = 0;
        running = false;
        state.visible = false;
        onSlow();
        return;
      }
      if (time - last >= FRAME - 2) {
        last = time;
        art.draw(now() - state.offset);
      }
      self.requestAnimationFrame(loop);
    }

    return {
      set: function (next) {
        var resized = ["width", "height", "ratio", "wide", "began"].some(function (name) {
          return next[name] !== state[name];
        });
        state = next;
        if (resized) art.size(state);
        if (resized || state.pausedAt !== null) art.draw(state.pausedAt === null ? now() - state.offset : state.pausedAt);
        if (running || state.pausedAt !== null || !state.visible) return;
        running = true;
        self.requestAnimationFrame(loop);
      },
      stop: function () {
        state.visible = false;
        art.free();
      },
    };
  }

  // This file is also the worker.
  if (typeof document === "undefined") {
    var thread = null;
    self.onmessage = function (event) {
      if (event.data.canvas) {
        thread =
          self.requestAnimationFrame &&
          player(event.data.canvas, function () {
            self.postMessage("slow");
          });
        self.postMessage(thread ? "ready" : "failed");
      }
      if (thread) thread.set(event.data.state);
    };
    return;
  }

  var canvas = document.getElementById("bulk");
  var button = document.getElementById("bulk-toggle");
  var source = document.currentScript && document.currentScript.src;
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // The clock is shared by all pages, so the picture does not jump on navigation.
  var store = window.sessionStorage;
  function read(key) {
    try {
      return parseFloat(store.getItem(key));
    } catch (e) {
      return NaN;
    }
  }
  function write(key, value) {
    try {
      if (value === null) store.removeItem(key);
      else store.setItem(key, String(value));
    } catch (e) {
      /* private mode: the picture just restarts */
    }
  }
  var state = { offset: read("bulk-offset") || 0, pausedAt: read("bulk-paused"), began: read("bulk-began"), visible: true };
  if (isNaN(state.pausedAt)) state.pausedAt = null;

  // The first pentagon is a regular one. The grid starts long enough before the first
  // page view for it to be inflated away, so what one sees is random from the start.
  // Later pages repeat this history, so it does not jump. After ten hours it starts
  // afresh.
  var moment = state.pausedAt === null ? now() - state.offset : state.pausedAt;
  if (!(state.began <= moment && moment - state.began < LONGEST)) {
    state.began = moment - HISTORY;
    write("bulk-began", state.began);
  }

  function measure() {
    state.width = canvas.clientWidth;
    state.height = canvas.clientHeight;
    state.ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    state.wide = state.width > state.height || window.matchMedia("(max-width: 899px)").matches;
    state.visible = canvas.getBoundingClientRect().bottom > 0;
  }
  function pause() {
    state.pausedAt = now() - state.offset;
    update();
  }

  var players = [player(canvas, pause)];
  if (!players[0]) return; // keep the still image

  function update() {
    players.forEach(function (one) {
      one.set(Object.assign({}, state));
    });
    if (!button) return;
    var text = state.pausedAt === null ? "Pause the background" : "Play the background";
    button.setAttribute("aria-label", text);
    button.title = text;
    button.firstElementChild.className = "fa-solid " + (state.pausedAt === null ? "fa-pause" : "fa-play");
  }
  measure();
  update();

  var observer = new ResizeObserver(function () {
    var before = JSON.stringify(state);
    measure();
    if (JSON.stringify(state) !== before) update();
  });
  observer.observe(canvas);
  window.addEventListener(
    "scroll",
    function () {
      var before = state.visible;
      state.visible = canvas.getBoundingClientRect().bottom > 0;
      if (state.visible !== before) update();
    },
    { passive: true }
  );

  // Every frame that a page draws makes the browser go through its whole routine for
  // updating pages, which takes longer than the drawing. A worker avoids this. The
  // page draws until the worker is ready, on a second canvas above the first one.
  // Both show the same picture at the same moment, so the change cannot be seen.
  (function handOver() {
    if (!window.Worker || !canvas.transferControlToOffscreen || !source) return;
    var first = canvas;
    var second = canvas.cloneNode();
    var worker;
    second.removeAttribute("id");
    second.style.background = "none";
    first.after(second);
    function giveUp() {
      if (worker) worker.terminate();
      players.length = 1;
      second.remove();
    }
    try {
      var surface = second.transferControlToOffscreen();
      worker = new Worker(source);
      worker.postMessage({ canvas: surface, state: state }, [surface]);
    } catch (e) {
      giveUp();
      return;
    }
    players.push({
      set: function (next) {
        worker.postMessage({ state: next });
      },
    });
    worker.onerror = giveUp;
    worker.onmessage = function (event) {
      if (event.data === "failed") giveUp();
      if (event.data === "slow") pause();
      if (event.data !== "ready") return;
      worker.onerror = null;
      // Leave its first frames some time to reach the screen.
      window.setTimeout(function () {
        players.shift().stop();
        canvas = second;
        observer.observe(second);
        first.remove();
        second.id = "bulk";
      }, 200);
    };
  })();

  if (button) {
    button.hidden = false;
    button.addEventListener("click", function () {
      if (state.pausedAt === null) {
        pause();
        write("bulk-paused", state.pausedAt);
      } else {
        state.offset = now() - state.pausedAt;
        state.pausedAt = null;
        write("bulk-offset", state.offset);
        write("bulk-paused", null);
        update();
      }
    });
  }

  window.saveStills = function () {
    [
      ["bulk-tall", 420, 1100],
      ["bulk-wide", 1000, 330],
    ].forEach(function (still) {
      var sheet = document.createElement("canvas");
      var art = artwork(sheet);
      art.size({ width: still[1], height: still[2], ratio: 1.5, wide: still[1] > still[2], began: STILL_AT - HISTORY });
      art.draw(STILL_AT);
      var link = document.createElement("a");
      link.download = still[0] + ".jpg";
      link.href = sheet.toDataURL("image/jpeg", 0.86);
      link.click();
      art.free();
    });
  };
})();
