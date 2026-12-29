/* heroCar.js — DARB BADR hero car.
 * Procedural, no external assets. Body is a lofted set of cross-sections,
 * so every panel is a smooth curved surface with real reflections.
 *
 *   import { buildHeroCar } from './heroCar.js';
 *   const car = buildHeroCar(THREE, { paint: 0xd4581e });
 *   scene.add(car.group);
 *   car.update(dt, speed, steer);   // speed m/s, steer radians (front wheels)
 *
 * "Inspired by" a mid-engine coupe. No manufacturer names or logos.
 */
export function buildHeroCar(THREE, opts = {}) {
  const T = THREE;
  const paintHex = opts.paint === undefined ? 0xd4581e : opts.paint;
  const detail = opts.detail === undefined ? 1 : opts.detail;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const V3 = (x, y, z) => new T.Vector3(x, y, z);

  // ---------------------------------------------------------------- geometry
  const L = 4.62;                 // overall length
  const X0 = -L / 2, X1 = L / 2;  // rear .. front
  const WHEEL_R_F = 0.335, WHEEL_R_R = 0.345;
  const AXLE_F = 1.36, AXLE_R = -1.36;
  const TRACK_F = 0.815, TRACK_R = 0.795;   // wheel centre |z|
  const ARCH_R = 0.405;           // wheel-arch opening radius
  const WHEEL_W_F = 0.245, WHEEL_W_R = 0.285;

  // ---- longitudinal profile keyframes (x, halfWidths, heights) --------------
  const FIELDS = ['w', 'wTop', 'yTop', 'yBelt', 'sill', 'crown'];
  const KEY = [
    { x: X0,        w: 0.815, wTop: 0.730, yTop: 0.845, yBelt: 0.808, sill: 0.300, crown: 0.020 },
    { x: X0 + 0.13, w: 0.905, wTop: 0.800, yTop: 0.892, yBelt: 0.838, sill: 0.268, crown: 0.024 },
    { x: X0 + 0.36, w: 0.950, wTop: 0.836, yTop: 0.938, yBelt: 0.868, sill: 0.232, crown: 0.028 },
    { x: -1.70,     w: 0.968, wTop: 0.858, yTop: 0.962, yBelt: 0.892, sill: 0.200, crown: 0.030 },
    { x: -1.36,     w: 0.968, wTop: 0.870, yTop: 0.972, yBelt: 0.898, sill: 0.175, crown: 0.030 },
    { x: -1.05,     w: 0.942, wTop: 0.790, yTop: 1.000, yBelt: 0.874, sill: 0.163, crown: 0.026 },
    { x: -0.80,     w: 0.930, wTop: 0.665, yTop: 1.098, yBelt: 0.848, sill: 0.158, crown: 0.022 },
    { x: -0.45,     w: 0.924, wTop: 0.616, yTop: 1.192, yBelt: 0.812, sill: 0.156, crown: 0.018 },
    { x: -0.15,     w: 0.922, wTop: 0.600, yTop: 1.208, yBelt: 0.798, sill: 0.154, crown: 0.016 },
    { x: 0.10,      w: 0.922, wTop: 0.606, yTop: 1.204, yBelt: 0.792, sill: 0.152, crown: 0.016 },
    { x: 0.28,      w: 0.924, wTop: 0.624, yTop: 1.180, yBelt: 0.790, sill: 0.150, crown: 0.018 },
    { x: 0.48,      w: 0.928, wTop: 0.700, yTop: 1.058, yBelt: 0.798, sill: 0.148, crown: 0.020 },
    { x: 0.62,      w: 0.936, wTop: 0.790, yTop: 0.940, yBelt: 0.808, sill: 0.147, crown: 0.022 },
    { x: 0.88,      w: 0.950, wTop: 0.842, yTop: 0.852, yBelt: 0.782, sill: 0.146, crown: 0.026 },
    { x: 1.15,      w: 0.966, wTop: 0.864, yTop: 0.800, yBelt: 0.750, sill: 0.144, crown: 0.030 },
    { x: 1.36,      w: 0.968, wTop: 0.870, yTop: 0.782, yBelt: 0.738, sill: 0.144, crown: 0.030 },
    { x: 1.62,      w: 0.952, wTop: 0.850, yTop: 0.748, yBelt: 0.714, sill: 0.148, crown: 0.032 },
    { x: 1.90,      w: 0.918, wTop: 0.800, yTop: 0.700, yBelt: 0.676, sill: 0.160, crown: 0.032 },
    { x: 2.10,      w: 0.878, wTop: 0.748, yTop: 0.652, yBelt: 0.634, sill: 0.180, crown: 0.030 },
    { x: 2.22,      w: 0.845, wTop: 0.720, yTop: 0.604, yBelt: 0.590, sill: 0.200, crown: 0.026 },
    { x: X1,        w: 0.790, wTop: 0.676, yTop: 0.556, yBelt: 0.544, sill: 0.196, crown: 0.024 },
  ];


  function hermite(y0, y1, y2, y3, t) {
    const m1 = 0.5 * (y2 - y0), m2 = 0.5 * (y3 - y1);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * m2;
  }
  function profileAt(x) {
    const n = KEY.length;
    if (x <= KEY[0].x) return Object.assign({}, KEY[0]);
    if (x >= KEY[n - 1].x) return Object.assign({}, KEY[n - 1]);
    let i = 0;
    while (i < n - 2 && x > KEY[i + 1].x) i++;
    const p0 = KEY[Math.max(0, i - 1)], p1 = KEY[i], p2 = KEY[i + 1], p3 = KEY[Math.min(n - 1, i + 2)];
    const t = (x - p1.x) / (p2.x - p1.x);
    const out = { x };
    for (const k of FIELDS) out[k] = hermite(p0[k], p1[k], p2[k], p3[k], t);
    out.wTop = Math.min(out.wTop, out.w);
    out.yBelt = Math.min(out.yBelt, out.yTop - 0.02);
    out.yBelt = Math.max(out.yBelt, out.sill + 0.08);
    return out;
  }

  // wheel-arch opening height at x (0 where there is no opening)
  function archLiftAt(x) {
    let best = 0;
    for (const ax of [AXLE_F, AXLE_R]) {
      const dx = Math.abs(x - ax);
      const p = profileAt(x);
      if (dx >= ARCH_R) continue;
      const cy = ax === AXLE_F ? WHEEL_R_F : WHEEL_R_R;
      const yArch = cy + Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dx * dx));
      const lim = Math.sqrt(Math.max(0, ARCH_R * ARCH_R - Math.pow(p.sill - cy, 2)));
      if (dx > lim) continue;             // arch meets the sill line here
      best = Math.max(best, yArch - p.sill);
    }
    return best;
  }

  // ---- one cross-section: right half, top centre -> bottom centre ----------
  const NT = 9, NC1 = 5, NU = 11, NL = 15, NC2 = 4, NB = 8;   // segment samples
  const KH = NT + NC1 + NU + NL + NC2 + NB;                    // right half points
  const RING = KH * 2 - 2;

  function sectionAt(x) {
    const p = profileAt(x);
    const lift = archLiftAt(x);
    const w = p.w, wTop = p.wTop, yTop = p.yTop;
    const yBelt = p.yBelt;
    const wBelt = w * 0.988;
    const sill = p.sill, yOuter = sill + lift;
    const wBot = w * 0.968;
    const rt = Math.min(0.075, Math.max(0.02, (yTop - yBelt) * 0.30, wTop * 0.055));
    const rb = Math.min(0.055, Math.max(0.012, (yBelt - yOuter) * 0.16));
    const crown = p.crown;

    const half = [];   // [z,y,seg,t]
    const push = (z, y, seg, t) => half.push([z, y, seg, t]);

    // top deck, crowned
    const zTopEnd = Math.max(0.02, wTop - rt);
    for (let i = 0; i <= NT; i++) {
      const t = i / NT, z = t * zTopEnd;
      push(z, yTop - crown * Math.pow(z / wTop, 2), 'top', t);
    }
    // top corner
    const yA = half[half.length - 1][1], yB = yTop - rt;
    const c1 = [zTopEnd + rt * 0.42, yA], c2 = [wTop, yB + rt * 0.55];
    for (let i = 1; i <= NC1; i++) {
      const t = i / NC1, u = 1 - t;
      const z = u * u * u * zTopEnd + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * wTop;
      const y = u * u * u * yA + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * yB;
      push(z, y, 'tcorner', t);
    }
    // tumblehome: roof edge down to belt line
    {
      const p0 = [wTop, yB];
      const cA = [wTop + 0.012, yB - 0.30 * (yB - yBelt)];
      const cB = [wBelt + 0.022, yBelt + 0.42 * (yB - yBelt)];
      const p3 = [wBelt, yBelt];
      for (let i = 1; i <= NU; i++) {
        const t = i / NU, u = 1 - t;
        const z = u * u * u * p0[0] + 3 * u * u * t * cA[0] + 3 * u * t * t * cB[0] + t * t * t * p3[0];
        const y = u * u * u * p0[1] + 3 * u * u * t * cA[1] + 3 * u * t * t * cB[1] + t * t * t * p3[1];
        push(z, y, 'upper', t);
      }
    }
    // main flank: belt line down to the sill / arch lip
    {
      const yB0 = yBelt, yB3 = yOuter + rb;
      const p0 = [wBelt, yB0];
      const cA = [w * 1.0, yB0 - 0.26 * (yB0 - yB3)];
      const cB = [w * 1.0, yB3 + 0.34 * (yB0 - yB3)];
      const p3 = [wBot, yB3];
      for (let i = 1; i <= NL; i++) {
        const t = i / NL, u = 1 - t;
        const z = u * u * u * p0[0] + 3 * u * u * t * cA[0] + 3 * u * t * t * cB[0] + t * t * t * p3[0];
        const y = u * u * u * p0[1] + 3 * u * u * t * cA[1] + 3 * u * t * t * cB[1] + t * t * t * p3[1];
        push(z, y, 'flank', t);
      }
    }
    // bottom corner
    {
      const z0 = wBot, y0 = yOuter + rb;
      const z1 = wBot - rb * 0.82, y1 = yOuter;
      const cA = [wBot, yOuter + rb * 0.42], cB = [wBot - rb * 0.34, yOuter];
      for (let i = 1; i <= NC2; i++) {
        const t = i / NC2, u = 1 - t;
        const z = u * u * u * z0 + 3 * u * u * t * cA[0] + 3 * u * t * t * cB[0] + t * t * t * z1;
        const y = u * u * u * y0 + 3 * u * u * t * cA[1] + 3 * u * t * t * cB[1] + t * t * t * y1;
        push(z, y, 'bcorner', t);
      }
    }
    // floor: dips down between the wheels, lifts into the arch at the sides
    {
      const z0 = wBot - rb * 0.82;
      for (let i = 1; i <= NB; i++) {
        const t = i / NB, z = z0 * (1 - t);
        const liftZ = lift * smooth(0.34, 0.97, z / wBot);
        push(z, sill + liftZ, 'floor', t);
      }
    }
    // mirror
    const ring = [];
    for (let i = 0; i < KH; i++) ring.push(half[i]);
    for (let i = KH - 2; i >= 1; i--) {
      const h = half[i];
      ring.push([-h[0], h[1], h[2], h[3]]);
    }
    return { ring, p, lift, wBot, wTop, yTop, yBelt, sill, yOuter, w };
  }

  // ---- station list -------------------------------------------------------
  const stations = [];
  {
    const step = 0.026;
    const seams = [0.72, -0.50];        // door shut lines
    const tops = [1.44, -1.62];         // front lid + rear deck seams
    const xs = [];
    for (let x = X0 + 0.004; x < X1 - 0.004; x += step) xs.push(x);
    xs.push(X1 - 0.004);
    for (const s of seams.concat(tops)) {
      for (const d of [-0.013, -0.006, 0, 0.006, 0.013]) xs.push(s + d);
    }
    xs.sort((a, b) => a - b);
    const uniq = [];
    for (const x of xs) if (!uniq.length || x - uniq[uniq.length - 1] > 0.0018) uniq.push(x);
    for (const x of uniq) stations.push({ x, ...sectionAt(x) });
  }

  // ---- build the loft -----------------------------------------------------
  const NS = stations.length;
  const pos = new Float32Array(NS * RING * 3);
  for (let i = 0; i < NS; i++) {
    const st = stations[i];
    for (let j = 0; j < RING; j++) {
      const r = st.ring[j];
      const k = (i * RING + j) * 3;
      pos[k] = st.x; pos[k + 1] = r[1]; pos[k + 2] = r[0];
    }
  }

  // vertex normals of the raw loft (used for seam grooves and panel offsets)
  const nrm = new Float32Array(NS * RING * 3);
  {
    const a = V3(0, 0, 0), b = V3(0, 0, 0), c = V3(0, 0, 0), d = V3(0, 0, 0);
    const e1 = V3(0, 0, 0), e2 = V3(0, 0, 0), n = V3(0, 0, 0);
    const get = (i, j, out) => {
      const ii = clamp(i, 0, NS - 1), jj = ((j % RING) + RING) % RING;
      const k = (ii * RING + jj) * 3;
      return out.set(pos[k], pos[k + 1], pos[k + 2]);
    };
    for (let i = 0; i < NS; i++) {
      for (let j = 0; j < RING; j++) {
        get(i - 1, j, a); get(i + 1, j, b); get(i, j - 1, c); get(i, j + 1, d);
        e1.subVectors(b, a); e2.subVectors(d, c); n.crossVectors(e1, e2).normalize();
        const k = (i * RING + j) * 3;
        nrm[k] = -n.x; nrm[k + 1] = -n.y; nrm[k + 2] = -n.z;
      }
    }
  }

  // ---- panel shut lines: real recessed grooves ----------------------------
  const SEAMS = [
    { x: 0.72, kind: 'side' },
    { x: -0.50, kind: 'side' },
    { x: 1.44, kind: 'top' },
    { x: -1.62, kind: 'top' },
  ];
  for (let i = 0; i < NS; i++) {
    const st = stations[i];
    for (let j = 0; j < RING; j++) {
      const r = st.ring[j];
      let depth = 0;
      for (const s of SEAMS) {
        const dx = st.x - s.x;
        if (Math.abs(dx) > 0.03) continue;
        const prof = Math.exp(-Math.pow(dx / 0.0075, 2));
        const y = r[1], z = Math.abs(r[0]);
        if (s.kind === 'side') {
          const mask = smooth(st.sill + 0.06, st.sill + 0.13, y) * (1 - smooth(st.yBelt - 0.06, st.yBelt - 0.005, y))
            * smooth(0.42 * st.wBot, 0.55 * st.wBot, z);
          depth = Math.max(depth, 0.0062 * prof * mask);
        } else {
          const mask = smooth(st.yTop - 0.10, st.yTop - 0.035, y) * smooth(0.12, 0.20, z);
          depth = Math.max(depth, 0.0050 * prof * mask);
        }
      }
      if (depth > 0) {
        const k = (i * RING + j) * 3;
        pos[k] -= nrm[k] * depth; pos[k + 1] -= nrm[k + 1] * depth; pos[k + 2] -= nrm[k + 2] * depth;
      }
    }
  }

  // indices
  const idx = [];
  for (let i = 0; i < NS - 1; i++) {
    for (let j = 0; j < RING; j++) {
      const j2 = (j + 1) % RING;
      const a = i * RING + j, b = i * RING + j2, c = (i + 1) * RING + j, d = (i + 1) * RING + j2;
      idx.push(a, b, c, b, d, c);
    }
  }
  function bodyGeometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos.slice(), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // ---- end caps -----------------------------------------------------------
  function capGeometry(forward) {
    const i = forward ? NS - 1 : 0;
    const st = stations[i];
    const verts = [], index = [];
    const cx = st.x + (forward ? 0.085 : -0.014);
    const cy = st.sill + (st.yTop - st.sill) * 0.38;
    for (let j = 0; j < RING; j++) {
      const r = st.ring[j];
      verts.push(st.x, r[1], r[0]);
    }
    const centre = RING;
    verts.push(cx, cy, 0);
    for (let j = 0; j < RING; j++) {
      const j2 = (j + 1) % RING;
      if (forward) index.push(centre, j, j2); else index.push(centre, j2, j);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  // ---- patch extracted from the loft (glass, intakes) ---------------------
  // jList: ring indices in order; x0..x1 station range; off: outward offset
  function patchGeometry(x0, x1, jList, off, opts2 = {}) {
    const cols = [];
    for (let i = 0; i < NS; i++) if (stations[i].x >= x0 && stations[i].x <= x1) cols.push(i);
    if (cols.length < 2) return null;
    const rows = jList.length;
    const verts = [];
    for (const i of cols) {
      for (const j of jList) {
        const k = (i * RING + j) * 3;
        const shrink = opts2.shrinkY === undefined ? 0 : opts2.shrinkY;
        verts.push(pos[k] + nrm[k] * off, pos[k + 1] + nrm[k + 1] * off + shrink, pos[k + 2] + nrm[k + 2] * off);
      }
    }
    const index = [];
    for (let c = 0; c < cols.length - 1; c++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = c * rows + r, b = c * rows + r + 1, d = (c + 1) * rows + r, e = (c + 1) * rows + r + 1;
        index.push(a, d, b, b, d, e);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    g.setIndex(index);
    // use the body's own normals so the panel shades exactly like the surface
    const nrmAttr = new Float32Array(verts.length);
    let k = 0;
    for (const i of cols) {
      for (const j of jList) {
        const nk = (i * RING + j) * 3;
        nrmAttr[k++] = nrm[nk]; nrmAttr[k++] = nrm[nk + 1]; nrmAttr[k++] = nrm[nk + 2];
      }
    }
    g.setAttribute('normal', new T.BufferAttribute(nrmAttr, 3));
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    const ax = new T.Vector3(), bx = new T.Vector3(), cx2 = new T.Vector3(), vn = new T.Vector3();
    const fn = new T.Vector3(), tmp = new T.Vector3();
    for (let t = 0; t < index.length; t += 3) {
      const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2];
      ax.fromArray(P, i0 * 3); bx.fromArray(P, i1 * 3); cx2.fromArray(P, i2 * 3);
      fn.subVectors(bx, ax).cross(tmp.subVectors(cx2, ax));
      vn.set(0, 0, 0).add(tmp.fromArray(N, i0 * 3)).add(tmp.fromArray(N, i1 * 3)).add(tmp.fromArray(N, i2 * 3));
      if (fn.dot(vn) < 0) { index[t + 1] = i2; index[t + 2] = i1; }
    }
    return g;
  }

  // ring index of the belt line (start of the 'upper' segment)
  const J_BELT = NT + NC1 + NU;          // last point of the upper segment
  function upperArc() {
    // top centre (0) around to the belt on both sides
    const a = [];
    for (let j = RING - J_BELT; j < RING; j++) a.push(j);
    for (let j = 0; j <= J_BELT; j++) a.push(j);
    return a;
  }
  function sideArc() {  // flank band on the right side, belt -> sill
    const a = [];
    for (let j = J_BELT; j <= J_BELT + NL; j++) a.push(j);
    return a;
  }

  // =========================================================== materials
  const envIntensity = opts.envMapIntensity === undefined ? 1.15 : opts.envMapIntensity;
  const mats = {
    paint: new T.MeshPhysicalMaterial({
      color: paintHex, metalness: 0.55, roughness: 0.28,
      clearcoat: 1.0, clearcoatRoughness: 0.045,
      envMapIntensity: envIntensity, flatShading: false,
    }),
    paintDark: new T.MeshPhysicalMaterial({
      color: new T.Color(paintHex).multiplyScalar(0.55), metalness: 0.6, roughness: 0.34,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: envIntensity,
    }),
    glass: new T.MeshPhysicalMaterial({
      color: 0x0c1116, metalness: 0.15, roughness: 0.24,
      clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.05,
      side: T.DoubleSide, transparent: false,
    }),
    glassDark: new T.MeshPhysicalMaterial({
      color: 0x05070a, metalness: 0.1, roughness: 0.10,
      transparent: true, opacity: 0.86, envMapIntensity: 1.4, side: T.DoubleSide,
    }),
    trim: new T.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.35, roughness: 0.45, envMapIntensity: 0.8 }),
    rubber: new T.MeshStandardMaterial({ color: 0x101113, metalness: 0.0, roughness: 0.92 }),
    tyre: new T.MeshStandardMaterial({ color: 0x0d0e10, metalness: 0.0, roughness: 0.86 }),
    chrome: new T.MeshStandardMaterial({ color: 0xd8dde3, metalness: 1.0, roughness: 0.14, envMapIntensity: 1.5 }),
    alloy: new T.MeshStandardMaterial({ color: 0x2b2f36, metalness: 1.0, roughness: 0.26, envMapIntensity: 1.4 }),
    alloyLight: new T.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 1.0, roughness: 0.22, envMapIntensity: 1.4 }),
    disc: new T.MeshStandardMaterial({ color: 0x5a5f66, metalness: 0.95, roughness: 0.42 }),
    caliper: new T.MeshStandardMaterial({ color: 0xa8231c, metalness: 0.35, roughness: 0.34 }),
    lens: new T.MeshPhysicalMaterial({
      color: 0xdfe9ff, metalness: 0.0, roughness: 0.06, transparent: true, opacity: 0.42,
      envMapIntensity: 2.4, clearcoat: 1.0,
    }),
    drl: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f0ff, emissiveIntensity: 3.4, roughness: 0.25 }),
    tail: new T.MeshStandardMaterial({ color: 0x3a0407, emissive: 0xff1018, emissiveIntensity: 1.4, roughness: 0.3 }),
    plate: new T.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.55, metalness: 0.0 }),
  };

  const group = new T.Group();
  group.name = 'heroCar';

  // ---- body --------------------------------------------------------------
  const bodyMat = mats.paint;
  const body = new T.Mesh(bodyGeometry(), bodyMat);
  body.castShadow = true; body.receiveShadow = true;
  group.add(body);

  const frontCap = new T.Mesh(capGeometry(true), mats.paint);
  const rearCap = new T.Mesh(capGeometry(false), mats.paint);
  frontCap.castShadow = rearCap.castShadow = true;
  group.add(frontCap, rearCap);

  // greenhouse glass over windshield -> roof -> rear screen
  const canopyGeo = patchGeometry(-0.99, 0.605, upperArc(), 0.005);
  if (canopyGeo) {
    const canopy = new T.Mesh(canopyGeo, mats.glass);
    group.add(canopy);
  }
  // engine cover glass on the rear deck
  {
    const st0 = stations.find(s => s.x > -1.62) || stations[0];
    const arc = [];
    for (let j = RING - (NT + NC1 + 2); j < RING; j++) arc.push(j);
    for (let j = 0; j <= NT + NC1 + 2; j++) arc.push(j);
    const g = patchGeometry(-1.60, -1.06, arc, 0.004);
    if (g) { const m = new T.Mesh(g, mats.glassDark); m.renderOrder = 2; group.add(m); }
  }
  // side intake behind the door: recessed dark scoop
  {
    const j0 = J_BELT - 6, j1 = J_BELT + 9;
    const arcR = [], arcL = [];
    for (let j = j0; j <= j1; j++) { arcR.push(j); arcL.push(RING - j); }
    for (const [arc, x0, x1] of [[arcR, -0.92, -0.30], [arcL, -0.92, -0.30]]) {
      const g = patchGeometry(x0, x1, arc, -0.030);
      if (g) {
        const m = new T.Mesh(g, mats.trim);
        group.add(m);
      }
    }
  }

  // =========================================================== wheels
  const wheels = [];
  function buildWheel(radius, width, isRear) {
    const w = new T.Group();
    const spin = new T.Group();
    w.add(spin);

    // tyre: lathed sidewall profile
    {
      const hw = width / 2;
      const pts = [
        new T.Vector2(radius * 0.70, -hw * 0.86),
        new T.Vector2(radius * 0.84, -hw * 0.99),
        new T.Vector2(radius * 0.945, -hw * 0.97),
        new T.Vector2(radius * 0.995, -hw * 0.80),
        new T.Vector2(radius * 1.0, -hw * 0.42),
        new T.Vector2(radius * 1.0, 0),
        new T.Vector2(radius * 1.0, hw * 0.42),
        new T.Vector2(radius * 0.995, hw * 0.80),
        new T.Vector2(radius * 0.945, hw * 0.97),
        new T.Vector2(radius * 0.84, hw * 0.99),
        new T.Vector2(radius * 0.70, hw * 0.86),
      ];
      const lathe = new T.LatheGeometry(pts, 56);
      lathe.rotateX(Math.PI / 2);
      const tyre = new T.Mesh(lathe, mats.tyre);
      tyre.castShadow = true;
      spin.add(tyre);
      // tread grooves
      for (const gy of [-0.30, 0, 0.30]) {
        const ring = new T.Mesh(new T.TorusGeometry(radius * 1.001, 0.006, 6, 56), mats.rubber);
        ring.rotation.y = 0; ring.position.z = gy * width;
        ring.rotation.x = 0;
        spin.add(ring);
      }
    }

    // rim
    {
      const rimR = radius * 0.715;
      const barrel = new T.Mesh(new T.CylinderGeometry(rimR, rimR, width * 0.86, 40, 1, true), mats.alloy);
      barrel.rotation.x = Math.PI / 2;
      spin.add(barrel);

      const lip = new T.Mesh(new T.TorusGeometry(rimR, 0.012, 8, 48), mats.alloyLight);
      lip.position.z = width * 0.43;
      spin.add(lip);

      const face = new T.Group();
      face.position.z = width * 0.20;
      // hub
      const hub = new T.Mesh(new T.CylinderGeometry(rimR * 0.26, rimR * 0.30, 0.055, 28), mats.alloy);
      hub.rotation.x = Math.PI / 2;
      face.add(hub);
      const cap = new T.Mesh(new T.CylinderGeometry(rimR * 0.145, rimR * 0.145, 0.02, 24), mats.chrome);
      cap.rotation.x = Math.PI / 2; cap.position.z = 0.032;
      face.add(cap);
      // spokes
      const nSpokes = 5;
      for (let s = 0; s < nSpokes; s++) {
        const a = (s / nSpokes) * Math.PI * 2;
        const spoke = new T.Group();
        const len = rimR * 0.78;
        const sh = new T.Shape();
        sh.moveTo(-0.028, 0);
        sh.lineTo(0.028, 0);
        sh.quadraticCurveTo(0.020, len * 0.55, 0.013, len);
        sh.lineTo(-0.013, len);
        sh.quadraticCurveTo(-0.020, len * 0.55, -0.028, 0);
        const geo = new T.ExtrudeGeometry(sh, { depth: 0.019, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 });
        const sp = new T.Mesh(geo, mats.alloy);
        sp.position.set(0, rimR * 0.16, -0.012);
        sp.rotation.y = 0;
        spoke.add(sp);
        spoke.rotation.z = a - Math.PI / 2;
        face.add(spoke);
      }
      // lug nuts
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 + 0.3;
        const nut = new T.Mesh(new T.CylinderGeometry(0.013, 0.013, 0.016, 6), mats.chrome);
        nut.rotation.x = Math.PI / 2;
        nut.position.set(Math.cos(a) * rimR * 0.19, Math.sin(a) * rimR * 0.19, 0.036);
        face.add(nut);
      }
      spin.add(face);

      // brake disc + caliper (visible through the spokes)
      const disc = new T.Mesh(new T.CylinderGeometry(radius * 0.545, radius * 0.545, 0.026, 40), mats.disc);
      disc.rotation.x = Math.PI / 2;
      disc.position.z = -width * 0.02;
      spin.add(disc);
      const hat = new T.Mesh(new T.CylinderGeometry(radius * 0.24, radius * 0.26, 0.05, 24), mats.alloy);
      hat.rotation.x = Math.PI / 2;
      hat.position.z = width * 0.08;
      spin.add(hat);
      const cal = new T.Mesh(new T.TorusGeometry(radius * 0.47, 0.026, 8, 10, Math.PI * 0.42), mats.caliper);
      cal.position.z = -width * 0.02;
      cal.rotation.z = -0.35;
      spin.add(cal);
    }
    return { root: w, spin };
  }

  const wheelInfo = [];
  for (const [ax, rad, wid, isRear] of [[AXLE_F, WHEEL_R_F, WHEEL_W_F, false], [AXLE_R, WHEEL_R_R, WHEEL_W_R, true]]) {
    for (const side of [1, -1]) {
      const pivot = new T.Group();
      pivot.position.set(ax, rad, side * (ax > 0 ? TRACK_F : TRACK_R));
      const wh = buildWheel(rad, wid, isRear);
      if (side < 0) wh.root.rotation.y = Math.PI;   // face outward
      pivot.add(wh.root);
      group.add(pivot);
      wheelInfo.push({ pivot, spin: wh.spin, side, front: ax > 0, radius: rad });

      // arch liner
      const segs = 26, hw = wid * 0.55, r = ARCH_R * 0.975;
      const v = [], ix = [];
      for (let i = 0; i <= segs; i++) {
        const a = Math.PI * (i / segs);
        const y = Math.sin(a) * r, x = Math.cos(a) * r;
        v.push(x, y, -hw, x, y, hw);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
        ix.push(a, c, b, b, c, d);
      }
      const lg = new T.BufferGeometry();
      lg.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      lg.setIndex(ix); lg.computeVertexNormals();
      const liner = new T.Mesh(lg, new T.MeshStandardMaterial({ color: 0x08090a, roughness: 0.95, side: T.DoubleSide }));
      liner.position.set(ax, rad, side * (ax > 0 ? TRACK_F : TRACK_R));
      group.add(liner);
    }
  }

  // =========================================================== details
  function surfaceProbe(x, y) {
    const st = sectionAt(x);
    let best = null, bd = 1e9;
    for (const r of st.ring) {
      const d = Math.abs(r[1] - y);
      if (r[0] > 0 && d < bd) { bd = d; best = r; }
    }
    return { z: best ? best[0] : st.w * 0.9, y: best ? best[1] : y, st };
  }
  const RINGR = (j) => RING - j;   // mirrored ring index

  const jUpperBand = [];
  for (let j = J_BELT - NU + 2; j <= J_BELT - 1; j++) jUpperBand.push(j);
  const jFlankLow = [];
  for (let j = J_BELT + NL - 3; j <= J_BELT + NL; j++) jFlankLow.push(j);
  const jFlankMid = [];
  for (let j = J_BELT + 4; j <= J_BELT + 8; j++) jFlankMid.push(j);

  // headlight lenses on the front corners, cut from the body surface
  for (const side of [1, -1]) {
    const list = jUpperBand.map(j => (side > 0 ? j : RINGR(j))).reverse();
    const lens = patchGeometry(1.905, 2.145, list, 0.007);
    if (lens) { const m = new T.Mesh(lens, mats.lens); m.renderOrder = 3; group.add(m); }
    const inner = jUpperBand.slice(1, jUpperBand.length - 1).map(j => (side > 0 ? j : RINGR(j))).reverse();
    const drlG = patchGeometry(1.955, 2.105, inner, 0.010);
    if (drlG) { const m = new T.Mesh(drlG, mats.drl); group.add(m); }
  }

  // dark rocker band along the bottom of both flanks
  for (const side of [1, -1]) {
    const list = jFlankLow.map(j => (side > 0 ? j : RINGR(j))).reverse();
    const g = patchGeometry(-1.02, 1.02, list, 0.004);
    if (g) { const m = new T.Mesh(g, mats.trim); group.add(m); }
  }

  // side scoop behind the door: a real recess in the flank
  for (const side of [1, -1]) {
    const list = jFlankMid.map(j => (side > 0 ? j : RINGR(j))).reverse();
    const g = patchGeometry(-0.96, -0.56, list, -0.030);
    if (g) { const m = new T.Mesh(g, mats.trim); group.add(m); }
  }

  // mirrors
  for (const side of [1, -1]) {
    const probe = surfaceProbe(0.64, 0.80);
    const g = new T.Group();
    const stalk = new T.Mesh(new T.BoxGeometry(0.075, 0.026, 0.075), mats.trim);
    stalk.position.set(0, 0, side * 0.035);
    g.add(stalk);
    const shell = new T.Mesh(new T.SphereGeometry(0.062, 20, 14), mats.paint);
    shell.scale.set(1.45, 0.78, 0.60);
    shell.position.set(0.005, 0.028, side * 0.105);
    g.add(shell);
    const gl = new T.Mesh(new T.PlaneGeometry(0.10, 0.048), mats.chrome);
    gl.position.set(-0.048, 0.028, side * 0.132);
    gl.rotation.y = -side * 0.10;
    g.add(gl);
    g.position.set(0.64, 0.828, side * (probe.z * 0.965));
    group.add(g);
  }

  // door handles, flush with the flank
  for (const side of [1, -1]) {
    const probe = surfaceProbe(0.06, 0.70);
    const h = new T.Mesh(new T.BoxGeometry(0.13, 0.024, 0.024), mats.trim);
    h.position.set(0.06, 0.70, side * (probe.z - 0.003));
    group.add(h);
  }

  // front grille, splitter, corner intakes
  {
    const grille = new T.Mesh(new T.BoxGeometry(0.10, 0.115, 0.86), mats.trim);
    grille.position.set(2.255, 0.40, 0);
    group.add(grille);
    const splitter = new T.Mesh(new T.BoxGeometry(0.26, 0.022, 1.24), mats.trim);
    splitter.position.set(2.185, 0.302, 0);
    group.add(splitter);
    for (const side of [1, -1]) {
      const intake = new T.Mesh(new T.BoxGeometry(0.09, 0.085, 0.22), mats.trim);
      intake.position.set(2.20, 0.44, side * 0.50);
      intake.rotation.y = side * 0.30;
      group.add(intake);
    }
  }

  // rear: panel, light bar, diffuser, exhausts
  const tailMats = [];
  {
    const panel = new T.Mesh(new T.BoxGeometry(0.08, 0.24, 1.16), mats.trim);
    panel.position.set(-2.288, 0.63, 0);
    group.add(panel);
    for (const side of [1, -1]) {
      const lens = new T.Mesh(new T.BoxGeometry(0.05, 0.048, 0.46), mats.tail.clone());
      lens.position.set(-2.318, 0.742, side * 0.34);
      lens.rotation.y = side * 0.06;
      tailMats.push(lens.material);
      group.add(lens);
      const corner = new T.Mesh(new T.BoxGeometry(0.04, 0.040, 0.14), mats.tail.clone());
      corner.position.set(-2.316, 0.660, side * 0.56);
      tailMats.push(corner.material);
      group.add(corner);
    }
    const bar = new T.Mesh(new T.BoxGeometry(0.035, 0.022, 0.72), mats.tail.clone());
    bar.position.set(-2.320, 0.752, 0);
    tailMats.push(bar.material);
    group.add(bar);

    const diff = new T.Mesh(new T.BoxGeometry(0.22, 0.10, 1.02), mats.trim);
    diff.position.set(-2.20, 0.355, 0);
    group.add(diff);
    for (let i = -2; i <= 2; i++) {
      const fin = new T.Mesh(new T.BoxGeometry(0.20, 0.075, 0.014), mats.rubber);
      fin.position.set(-2.20, 0.35, i * 0.185);
      group.add(fin);
    }
    for (const side of [1, -1]) {
      for (const off of [-0.052, 0.052]) {
        const pipe = new T.Mesh(new T.CylinderGeometry(0.040, 0.040, 0.09, 18, 1, true), mats.chrome);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(-2.27, 0.435, side * 0.135 + off);
        group.add(pipe);
      }
    }
  }

  // ducktail: a lip folded into the rear deck
  {
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.055, 0.030, 0.115, 0.006);
    shape.lineTo(0.115, 0.0);
    shape.quadraticCurveTo(0.055, 0.016, 0, -0.006);
    const lip = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 1.34, bevelEnabled: false, curveSegments: 10 }), mats.paint);
    lip.rotation.y = -Math.PI / 2;
    lip.position.set(-2.20, 0.935, 0.67);
    group.add(lip);
  }

  // number plate
  {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#e9e9e4'; cx.fillRect(0, 0, 512, 128);
    cx.strokeStyle = '#1b1b1b'; cx.lineWidth = 8; cx.strokeRect(6, 6, 500, 116);
    cx.fillStyle = '#15161a'; cx.font = 'bold 74px system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('DARB', 256, 68);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    const plate = new T.Mesh(new T.PlaneGeometry(0.34, 0.085), new T.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    plate.position.set(-2.322, 0.545, 0);
    plate.rotation.y = -Math.PI / 2;
    group.add(plate);
  }

  // contact shadow — the car must never look like it floats
  let shadowMesh = null;
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const cx = cv.getContext('2d');
    const g = cx.createRadialGradient(128, 128, 6, 128, 128, 126);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.35, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.62, 'rgba(0,0,0,0.26)');
    g.addColorStop(0.85, 'rgba(0,0,0,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, 256, 256);
    const tex = new T.CanvasTexture(cv);
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.95 });
    shadowMesh = new T.Mesh(new T.PlaneGeometry(L * 0.99, 2.15), mat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.006;
    shadowMesh.renderOrder = 1;
    group.add(shadowMesh);
  }

  // ---------------------------------------------------------------- update
  let spinAngle = 0, prevSpeed = 0, brake = 0;
  const carState = { speed: 0 };

  function update(dt, speed, steer) {
    dt = Math.min(dt || 0, 0.1);
    const v = speed || 0;
    carState.speed = v;
    spinAngle += (v * dt) / 0.355;
    for (const wi of wheelInfo) {
      wi.spin.rotation.z = -spinAngle;
      if (wi.front) wi.pivot.rotation.y = clamp(steer || 0, -0.6, 0.6);
    }
    const decel = v < prevSpeed - 0.4;
    const target = decel ? 1 : 0;
    brake += (target - brake) * Math.min(1, dt * 8);
    for (const m of tailMats) m.emissiveIntensity = 0.55 + brake * 4.2;
    if (shadowMesh) {
      shadowMesh.material.opacity = 0.95 - Math.min(0.18, Math.abs(v) * 0.004);
    }
    prevSpeed = v;
  }

  update(0, 0, 0);

  // triangle count
  let triangles = 0;
  group.traverse(o => {
    if (o.isMesh && o.geometry) {
      const g = o.geometry;
      triangles += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    }
  });

  return { group, update, materials: mats, stats: { triangles: Math.round(triangles) }, wheels: wheelInfo };
}
