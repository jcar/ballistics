// Point-mass trajectory solver. Units: yards, inches, fps, grains, °F, feet.
// Works as a plain <script> (window.Ballistics) and from Node (require).
(function (root) {
  // Standard drag functions: [Mach, Cd]
  const DRAG = {
    G7: [[0,0.1198],[0.05,0.1197],[0.1,0.1196],[0.15,0.1194],[0.2,0.1193],[0.25,0.1194],[0.3,0.1194],[0.35,0.1194],[0.4,0.1193],[0.45,0.1193],[0.5,0.1194],[0.55,0.1193],[0.6,0.1194],[0.65,0.1197],[0.7,0.1202],[0.725,0.1207],[0.75,0.1215],[0.775,0.1226],[0.8,0.1242],[0.825,0.1266],[0.85,0.1306],[0.875,0.1368],[0.9,0.1464],[0.925,0.166],[0.95,0.2054],[0.975,0.2993],[1,0.3803],[1.025,0.4015],[1.05,0.4043],[1.075,0.4034],[1.1,0.4014],[1.125,0.3987],[1.15,0.3955],[1.2,0.3884],[1.25,0.381],[1.3,0.3732],[1.35,0.3657],[1.4,0.358],[1.5,0.344],[1.55,0.3376],[1.6,0.3315],[1.65,0.326],[1.7,0.3209],[1.75,0.316],[1.8,0.3117],[1.85,0.3078],[1.9,0.3042],[1.95,0.301],[2,0.298],[2.05,0.2951],[2.1,0.2922],[2.15,0.2892],[2.2,0.2864],[2.25,0.2835],[2.3,0.2807],[2.35,0.2779],[2.4,0.2752],[2.45,0.2725],[2.5,0.2697],[2.55,0.267],[2.6,0.2643],[2.65,0.2615],[2.7,0.2588],[2.75,0.2561],[2.8,0.2533],[2.85,0.2506],[2.9,0.2479],[2.95,0.2451],[3,0.2424],[3.1,0.2368],[3.2,0.2313],[3.3,0.2258],[3.4,0.2205],[3.5,0.2154],[3.6,0.2106],[3.7,0.206],[3.8,0.2017],[3.9,0.1975],[4,0.1935],[4.2,0.1861],[4.4,0.1793],[4.6,0.173],[4.8,0.1672],[5,0.1618]],
    G1: [[0,0.2629],[0.05,0.2558],[0.1,0.2487],[0.15,0.2413],[0.2,0.2344],[0.25,0.2278],[0.3,0.2214],[0.35,0.2155],[0.4,0.2104],[0.45,0.2061],[0.5,0.2032],[0.55,0.202],[0.6,0.2034],[0.7,0.2165],[0.725,0.223],[0.75,0.2313],[0.775,0.2417],[0.8,0.2546],[0.825,0.2706],[0.85,0.2901],[0.875,0.3136],[0.9,0.3415],[0.925,0.3734],[0.95,0.4084],[0.975,0.4448],[1,0.4805],[1.025,0.5136],[1.05,0.5427],[1.075,0.5677],[1.1,0.5883],[1.125,0.6053],[1.15,0.6191],[1.2,0.6393],[1.25,0.6518],[1.3,0.6589],[1.35,0.6621],[1.4,0.6625],[1.45,0.6607],[1.5,0.6573],[1.55,0.6528],[1.6,0.6474],[1.65,0.6413],[1.7,0.6347],[1.75,0.628],[1.8,0.621],[1.85,0.6141],[1.9,0.6072],[1.95,0.6003],[2,0.5934],[2.05,0.5867],[2.1,0.5804],[2.15,0.5743],[2.2,0.5685],[2.25,0.563],[2.3,0.5577],[2.35,0.5527],[2.4,0.5481],[2.45,0.5438],[2.5,0.5397],[2.6,0.5325],[2.7,0.5264],[2.8,0.5211],[2.9,0.5168],[3,0.5133],[3.1,0.5105],[3.2,0.5084],[3.3,0.5067],[3.4,0.5054],[3.5,0.504],[3.6,0.503],[3.7,0.5022],[3.8,0.5016],[3.9,0.501],[4,0.5006],[4.2,0.4998],[4.4,0.4995],[4.6,0.4992],[4.8,0.499],[5,0.4988]],
  };
  const G = 32.174; // ft/s²

  function cd(table, mach) {
    let lo = 0, hi = table.length - 1;
    if (mach >= table[hi][0]) return table[hi][1];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (table[mid][0] <= mach) lo = mid; else hi = mid;
    }
    const [m0, c0] = table[lo], [m1, c1] = table[hi];
    return c0 + (c1 - c0) * (mach - m0) / (m1 - m0);
  }

  // Air density (lb/ft³) and speed of sound (fps). Pressure comes from altitude
  // via the standard atmosphere; temperature is what you actually have.
  function air(altitudeFt, tempF) {
    const pressure = 29.92126 * Math.pow(1 - 6.8755856e-6 * altitudeFt, 5.2558797);
    const rankine = tempF + 459.67;
    return {
      density: 0.0764742 * (pressure / 29.92126) * (518.67 / rankine),
      sound: 49.0223 * Math.sqrt(rankine),
    };
  }

  // Fly one shot. Returns samples at every whole yard: height above the line of
  // sight (in), drift (in), speed (fps).
  function fly(load, env, angle, maxYards, crossFps) {
    const table = DRAG[load.model];
    const k = env.density * Math.PI / (1152 * load.bc);
    const accel = (v) => {
      const rz = v[2] - crossFps; // speed relative to the moving air
      const s = Math.hypot(v[0], v[1], rz);
      const d = k * s * cd(table, s / env.sound);
      return [-d * v[0], -d * v[1] - G, -d * rz];
    };
    const dt = 0.0005;
    let p = [0, -load.sightHeight / 12, 0];
    let v = [load.velocity * Math.cos(angle), load.velocity * Math.sin(angle), 0];
    const out = [{ path: p[1] * 12, drift: 0, speed: load.velocity }];
    const add = (a, b, h) => [a[0] + b[0] * h, a[1] + b[1] * h, a[2] + b[2] * h];
    while (out.length <= maxYards) {
      const mid = add(v, accel(v), dt / 2);         // midpoint method
      const np = add(p, mid, dt);
      const nv = add(v, accel(mid), dt);
      if (nv[0] < 300) break;
      while (out.length <= maxYards && np[0] >= out.length * 3) {
        const f = (out.length * 3 - p[0]) / (np[0] - p[0]);
        const s0 = Math.hypot(...v), s1 = Math.hypot(...nv);
        out.push({
          path: (p[1] + (np[1] - p[1]) * f) * 12,
          drift: (p[2] + (np[2] - p[2]) * f) * 12,
          speed: s0 + (s1 - s0) * f,
        });
      }
      p = np; v = nv;
    }
    return out;
  }

  // load: {velocity, bc, model:'G7'|'G1', weight, sightHeight, zero}
  // Returns at(yards) -> {path, drift (per 1 mph of full crosswind), speed, energy}
  function solve(load, altitudeFt, tempF, maxYards) {
    const env = air(altitudeFt, tempF);
    let angle = 0;
    for (let i = 0; i < 8; i++) {
      const hit = fly(load, env, angle, load.zero, 0)[load.zero];
      if (!hit) throw new Error('Bullet does not reach the zero distance');
      if (Math.abs(hit.path) < 0.0005) break;
      angle -= hit.path / 12 / (load.zero * 3);
    }
    // Drift is linear in wind speed at these ranges, so fly 10 mph and scale.
    const s = fly(load, env, angle, maxYards, 10 * 5280 / 3600);
    const at = (yards) => {
      const i = Math.max(0, Math.min(s.length - 2, Math.floor(yards)));
      const f = Math.max(0, Math.min(1, yards - i));
      const mix = (key) => s[i][key] + (s[i + 1][key] - s[i][key]) * f;
      const speed = mix('speed');
      return {
        path: mix('path'), drift: mix('drift') / 10, speed,
        energy: load.weight * speed * speed / 450437,
      };
    };
    return { at, max: s.length - 1 };
  }

  // Work out a G7 BC from an ammo box table. rows: [{yards, speed?, path?}], path in
  // inches (+high/-low). Boxes assume sea level, 59°F and a 1.5" scope height.
  // Returns {bc, at, worst: {speed, path}} or null if no sensible bullet fits.
  function fitBox(velocity, zero, rows) {
    const far = Math.max(zero, ...rows.map((r) => r.yards)) + 1;
    const run = (bc) => solve({ velocity, bc, model: 'G7', weight: 1, sightHeight: 1.5, zero }, 0, 59, far);
    const cost = (bc) => {
      const t = run(bc);
      return rows.reduce((sum, r) => {
        const a = t.at(r.yards);
        return sum + (r.speed ? ((a.speed - r.speed) / 5) ** 2 : 0) + (r.path != null ? ((a.path - r.path) / 0.1) ** 2 : 0);
      }, 0);
    };
    const LO = 0.08, HI = 0.6, g = 0.618034;
    let lo = LO, hi = HI, a = hi - g * (hi - lo), b = lo + g * (hi - lo), ca = cost(a), cb = cost(b);
    while (hi - lo > 0.0005) {
      if (ca < cb) { hi = b; b = a; cb = ca; a = hi - g * (hi - lo); ca = cost(a); }
      else { lo = a; a = b; ca = cb; b = lo + g * (hi - lo); cb = cost(b); }
    }
    const bc = Math.round((lo + hi) / 2 * 1000) / 1000;
    if (bc < LO + 0.005 || bc > HI - 0.005) return null;
    const t = run(bc), worst = { speed: 0, path: 0 };
    for (const r of rows) {
      const p = t.at(r.yards);
      if (r.speed) worst.speed = Math.max(worst.speed, Math.abs(p.speed - r.speed));
      if (r.path != null) worst.path = Math.max(worst.path, Math.abs(p.path - r.path));
    }
    return { bc, at: t.at, worst };
  }

  // One click, in inches at 100 yards.
  const MOA = 1.04720, MIL = 3.6;
  const CLICKS = {
    'moa4': { label: '¼ MOA', unit: 'MOA', step: 0.25, inches: 0.25 * MOA },
    'moa8': { label: '⅛ MOA', unit: 'MOA', step: 0.125, inches: 0.125 * MOA },
    'moa2': { label: '½ MOA', unit: 'MOA', step: 0.5, inches: 0.5 * MOA },
    'mil1': { label: '0.1 MIL', unit: 'MIL', step: 0.1, inches: 0.1 * MIL },
  };
  // Whole clicks that move the impact by `inches` at `yards`.
  const clicks = (inches, yards, click) => Math.round(inches / (click.inches * yards / 100)) || 0;

  const api = { solve, fitBox, clicks, CLICKS, air };
  if (typeof module !== 'undefined') module.exports = api; else root.Ballistics = api;
})(typeof self !== 'undefined' ? self : this);
