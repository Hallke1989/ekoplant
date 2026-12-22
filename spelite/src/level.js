// Parka plāns. Viss metros; +Z = "uz priekšu" no starta, y uz augšu.
export const HALF = 125;
export const START = { x: 0, z: -108, yaw: 0 };

// yaw 0 = brauc +Z virzienā. (x,z) = rampas sākums (zemā mala), profils: [garums, augstums, līkums]
export const RAMPS = [
  // Galvenā taisne: pāri mašīnām
  { x: 0, z: -62, yaw: 0, w: 11, len: 14, h: 2.8, kind: 'up' },
  { x: 0, z: -19, yaw: 0, w: 13, len: 14, h: 2.4, kind: 'down' },
  // Mega tramplīns rietumos (brauc -Z virzienā)
  { x: 72, z: 48, yaw: Math.PI, w: 13, len: 30, h: 8.5, kind: 'up' },
  { x: 72, z: -25, yaw: Math.PI, w: 17, len: 30, h: 6.5, kind: 'down' },
  // Mazais tramplīns ķegļos
  { x: -70, z: -70, yaw: 0, w: 9, len: 10, h: 1.7, kind: 'up' },
  // Šķērslēciens pāri autobusiem
  { x: 34, z: 92, yaw: -Math.PI / 2, w: 11, len: 15, h: 3.6, kind: 'up' },
  { x: -10, z: 92, yaw: -Math.PI / 2, w: 13, len: 15, h: 3, kind: 'down' },
  // Mazie "kamieļi"
  { x: -70, z: 40, yaw: 0, w: 9, len: 7, h: 1.1, kind: 'up' },
  { x: -70, z: 47, yaw: 0, w: 9, len: 7, h: 1.1, kind: 'down' },
  { x: -70, z: 62, yaw: 0, w: 9, len: 8, h: 1.6, kind: 'up' },
  { x: -70, z: 70, yaw: 0, w: 9, len: 8, h: 1.6, kind: 'down' },
  { x: 34, z: -84, yaw: Math.PI / 2, w: 9, len: 10, h: 2, kind: 'up' },
];
export const TABLE = { x: -34, z: 22, base: 13, top: 5.5, h: 3 };

export const rampY = (r, t) => (r.kind === 'up' ? r.h * Math.pow(t, 1.6) : r.h * Math.pow(1 - t, 1.25));

export const PROPS = {
  crate: { mass: 28, pts: 10, half: [0.65, 0.65, 0.65] },
  barrel: { mass: 22, pts: 15, r: 0.45, h: 1.25 },
  boom: { mass: 22, pts: 75, r: 0.45, h: 1.25 },
  cone: { mass: 4, pts: 5, half: [0.28, 0.4, 0.28] },
  pin: { mass: 30, pts: 25, half: [0.42, 1.5, 0.42] },
  car: { mass: 650, pts: 100, half: [0.92, 0.62, 2.1] },
  bus: { mass: 4000, pts: 300, half: [1.25, 1.4, 4.6] },
  ball: { mass: 45, pts: 50, r: 2.2 },
};

export function placeProps() {
  const out = [];
  const add = (type, x, z, y = 0, yaw = 0, tint = 0) => out.push({ type, x, y, z, yaw, tint });
  // mašīnu rinda zem pirmā lēciena
  for (let i = 0; i < 5; i++) add('car', 0, -44.5 + i * 3.6, 0, Math.PI / 2 + (i % 2 ? 0.05 : -0.04), i);
  // autobusi zem mega lēciena un šķērslēciena
  for (let i = 0; i < 4; i++) add('bus', 72, 10 - i * 5, 0, Math.PI / 2, i);
  for (let i = 0; i < 3; i++) add('bus', 13 - i * 5, 92, 0, 0, i + 1);
  // kastu piramīdas
  const pyramid = (cx, cz, n, alongX = true) => {
    for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) {
      const o = (i - (n - r - 1) / 2) * 1.36;
      add('crate', cx + (alongX ? o : 0), cz + (alongX ? 0 : o), r * 1.3);
    }
  };
  pyramid(0, 34, 6); pyramid(-105, 0, 5, false); pyramid(38, 55, 5);
  // ķegļi
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) add('pin', -70 + (i - r / 2) * 2.1, -36 + r * 1.9);
  // sprāgstošās mucas starp kastēm un parastās mucas
  for (const [x, z] of [[1.4, 36.2], [-2.6, 36.2], [38, 57], [-103, 1.5], [-42, 76], [-39.5, 77.5], [34, -42]]) add('boom', x, z);
  for (let i = 0; i < 9; i++) add('barrel', -44 + (i % 3) * 1.6, 73 + Math.floor(i / 3) * 1.6 + 5);
  for (let i = 0; i < 6; i++) add('barrel', 34 + (i % 3) * 1.3, -39 + Math.floor(i / 3) * 1.4);
  // mašīnu stāvvieta
  for (let i = 0; i < 6; i++) add('car', 30 + i * 3.4, 10, 0, 0.06 * (i % 3 - 1), i + 2);
  add('car', 30 + 1.7, 17, 0, 1.2, 1); add('car', 41, 18, 0, 2, 4);
  // konusi gar ieskrējieniem
  for (let i = 0; i < 6; i++) { add('cone', -6.5, -98 + i * 6); add('cone', 6.5, -98 + i * 6); }
  for (let i = 0; i < 5; i++) { add('cone', 64.5, 98 - i * 9); add('cone', 79.5, 98 - i * 9); }
  // milzu bumbas
  add('ball', -20, -25, 0, 0, 0); add('ball', 22, 30, 0, 0, 1); add('ball', -95, 55, 0, 0, 2);
  return out;
}

export const STARS = [
  [0, 6.2, -36], [0, 1.6, 12], [72, 14.5, 2], [72, 1.6, -80], [-70, 3.6, -52], [-70, 1.6, 100],
  [-34, 5, 22], [4, 7.5, 92], [-105, 1.6, -100], [105, 1.6, 105], [50, 4.6, -84], [-70, 4, 74],
];
export const REPAIRS = [[24, -14], [-104, 100], [-30, -80]];
