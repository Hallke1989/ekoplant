// Izbrauc parku bez grafikas un pārbauda, ka fizika un noteikumi strādā.
import assert from 'node:assert';
import { Sim } from '../src/sim.js';
const run = (sim, sec, inp = {}, each) => {
  Object.assign(sim.input, { left: 0, right: 0, gas: 0, brake: 0, nitro: 0 }, inp);
  for (let i = 0; i < sec * 60; i++) { sim.step(1 / 60); each && each(i / 60); }
};
const log = [];
const sim = new Sim((n, d) => log.push([n, d]));
const P = () => { const p = sim.car.position; return `x=${p.x.toFixed(1)} y=${p.y.toFixed(2)} z=${p.z.toFixed(1)} v=${sim.speed.toFixed(1)}`; };
const fresh = (x, z, yaw) => { sim.start('free'); log.length = 0; if (x !== undefined) sim.place(x, z, yaw); run(sim, 0.5); };
const jumps = () => log.filter((l) => l[0] === 'jump').map((l) => l[1]);
const show = (t) => console.log(t.padEnd(22), P(), 'hp', sim.health.toFixed(0), 'pts', sim.score, jumps().map((j) => `${j.dist.toFixed(0)}m/${j.time.toFixed(1)}s f${j.flips} s${j.spins} ${j.clean ? 'ok' : 'BAD'}`).join(', '));

fresh(); run(sim, 1); show('stāv'); assert(Math.abs(sim.speed) < 0.3 && sim.grounded === 4);
assert(sim.props.every((p) => !p.hit), 'nekas nekustas pats');
run(sim, 1, { gas: 1 }); show('gāze 1s'); assert(sim.speed > 5, 'gāze dzen uz priekšu');
fresh(); run(sim, 1, { gas: 1 }); run(sim, 1.2, { gas: 1, left: 1 }); show('pa kreisi'); assert(sim.car.position.x > 1, 'kreisi = +x');
fresh(0, 0, 0); run(sim, 1.5, { brake: 1 }); show('atpakaļgaita'); assert(sim.speed < -3);
fresh(); run(sim, 6.4, { gas: 1 }); show('1. tramplīns'); assert(jumps().some((j) => j.dist > 18 && j.clean));
fresh(); run(sim, 6, { gas: 1, nitro: 1 }); show('1. ar nitro');
fresh(72, 112, Math.PI); run(sim, 8.4, { gas: 1 }); show('mega'); assert(jumps().some((j) => j.dist > 35 && j.clean));
fresh(72, 112, Math.PI); sim.nitro = 100; let airs = 0;
run(sim, 8, { gas: 1, nitro: 1 }, () => { const air = sim.air && sim.clock - sim.air.t > 0.12; if (air) airs += 1 / 60; const r = sim.air ? -sim.air.rx : 0; sim.input.brake = air && sim.air.y > 5 && r < 5.2 ? 1 : 0; });
show('mega nitro + salto'); assert(jumps().some((j) => j.flips >= 1 && j.clean), 'salto izdodas');
fresh(-70, -112, 0); run(sim, 6, { gas: 1 }); show('ķegļi'); assert(log.some((l) => l[0] === 'smash' && l[1].prop.type === 'pin'));
fresh(108, 92, -Math.PI / 2); run(sim, 6, { gas: 1 }); show('šķērslēciens');
fresh(0, 5, 0); run(sim, 5, { gas: 1 }); show('kastes'); assert(log.some((l) => l[0] === 'explode')); assert(sim.stats.smashed > 8);
fresh(-34, -20, 0); run(sim, 4, { gas: 1 }); show('galds');
fresh(-70, 5, 0); run(sim, 6, { gas: 1 }); show('kamieļi');
fresh(100, -60, Math.PI / 2); run(sim, 4, { gas: 1 }); show('siena'); assert(sim.health < 100);
fresh(0, 0, 0); sim.car.quaternion.setFromEuler(0, 0, Math.PI); run(sim, 4); show('uz jumta'); assert(sim.dir(sim.car.position.clone().set(0, 1, 0)).y > 0.9);
// nejauša braukšana 3 x 130 s: nekas nedrīkst uzsprāgt NaN vai izkrist
let worst = 0, t0 = performance.now(), n = 0;
for (let r = 0; r < 3; r++) {
  sim.start('timed'); log.length = 0;
  for (let k = 0; k < 130; k++) {
    const q = Math.random();
    run(sim, 1, { gas: q < 0.9 ? 1 : 0, left: Math.random() < 0.25 ? 1 : 0, right: Math.random() < 0.25 ? 1 : 0, brake: q > 0.9 ? 1 : 0, nitro: Math.random() < 0.3 ? 1 : 0 });
    n += 60; const p = sim.car.position; assert(Number.isFinite(p.x + p.y + p.z)); worst = Math.max(worst, Math.abs(p.x), Math.abs(p.z));
  }
  assert(sim.over); show('nejauši ' + r); console.log('   ', JSON.stringify(sim.stats), log.find((l) => l[0] === 'over')[1].why, 'recover', log.filter((l) => l[0] === 'recover').length);
}
assert(worst < 135); console.log('ms/solis', ((performance.now() - t0) / n).toFixed(3)); console.log('VISS LABI');
