// Run: node test.js   Checks the solver against Hornady's published tables
// (hornady.com product pages, 24" test barrel, 200 yd zero, 1.5" sight height).
const { solve, fitBox, clicks, CLICKS } = require('./ballistics.js');
const loads = [
  ['175 ELD-X', 175, 3000, .347, [2861,2727,2597,2470,2347], [1.4,0,-6,-17.2,-34.2]],
  ['180 ELD-M', 180, 2975, .401, [2855,2739,2626,2516,2408], [1.4,0,-6,-17.1,-33.7]],
  ['160 CX',    160, 3000, .300, [2840,2686,2537,2393,2254], [1.5,0,-6.2,-17.9,-35.6]],
];
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('FAIL', msg); } };
for (const [name, weight, velocity, bc, speeds, paths] of loads) {
  const t = solve({ velocity, bc, model: 'G7', weight, sightHeight: 1.5, zero: 200 }, 0, 59, 1000);
  console.log('\n' + name + '   yd   speed(ours/Hornady)   path(ours/Hornady)');
  speeds.forEach((s, i) => {
    const yd = (i + 1) * 100, r = t.at(yd);
    console.log('          ', yd, ' ', r.speed.toFixed(0), '/', s, '     ', r.path.toFixed(2), '/', paths[i]);
    check(Math.abs(r.speed - s) <= 15, `${name} speed @${yd}`);
    check(Math.abs(r.path - paths[i]) <= 0.4, `${name} path @${yd}`);
  });
}
// Typing in the box table should recover the bullet from speeds, drops, or both.
for (const [name, , velocity, bc, speeds, paths] of loads) {
  for (const use of ['speeds', 'drops', 'both']) {
    const rows = speeds.map((s, i) => ({ yards: (i + 1) * 100, speed: use !== 'drops' ? s : undefined, path: use !== 'speeds' ? paths[i] : undefined }));
    const f = fitBox(velocity, 200, rows);
    const miss = Math.max(...paths.map((p, i) => Math.abs(f.at((i + 1) * 100).path - p)));
    console.log(`${name} from ${use}: G7 ${f.bc} (published ${bc}), worst drop miss ${miss.toFixed(2)}"`);
    check(Math.abs(f.bc - bc) < 0.02, `${name} BC from ${use}`);
    check(miss <= 0.3, `${name} drops from ${use}`);
  }
}
check(fitBox(3000, 200, [{ yards: 500, path: -12 }]) === null, 'impossible drops rejected');
// Click arithmetic: 1/4 MOA moves ~0.52" at 200 yd; 0.1 mil moves 0.72" at 200 yd.
check(clicks(5.236, 200, CLICKS.moa4) === 10, 'moa clicks');
check(clicks(7.2, 200, CLICKS.mil1) === 10, 'mil clicks');
check(clicks(-5.236, 200, CLICKS.moa4) === -10, 'down clicks');
console.log(bad ? `\n${bad} FAILED` : '\nAll checks passed');
process.exit(bad ? 1 : 0);
