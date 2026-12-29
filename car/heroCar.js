/* heroCar.js — hero car for DARB BADR.
 *
 * Model: "CarConcept" by Eric Chadwick (Darmstadt Graphics Group GmbH),
 * CC BY 4.0, via the Khronos glTF Sample Assets.
 *   https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
 * Attribution must stay visible wherever this model is shown.
 *
 *   const car = await buildHeroCar(THREE, { paint: 0xd4581e });
 *   scene.add(car.group);
 *   car.update(dt, speed, steer);      // m/s, radians
 *
 * Model space: +Z is the nose, +Y up, 1 unit = 1 m. The car sits on y = 0.
 */
import { GLTFLoader } from './GLTFLoader.js';
import { DRACOLoader } from './DRACOLoader.js';
import { mergeGeometries } from './BufferGeometryUtils.js';

export const PRESETS = [
  { name: 'Carmine Candy', color: 0xb3200e, metalness: 0.55, roughness: 0.22 },
  { name: 'Black',         color: 0x0a0a0c, metalness: 0.85, roughness: 0.18 },
  { name: 'White',         color: 0xf2f3f5, metalness: 0.25, roughness: 0.28 },
  { name: 'Silver',        color: 0xb9bcc2, metalness: 0.95, roughness: 0.20 },
  { name: 'Blue',          color: 0x13418f, metalness: 0.55, roughness: 0.24 },
  { name: 'Matte Grey',    color: 0x4a4e55, metalness: 0.30, roughness: 0.62 },
  { name: 'Orange',        color: 0xd4581e, metalness: 0.50, roughness: 0.26 },
  { name: 'Yellow',        color: 0xe8b207, metalness: 0.45, roughness: 0.24 },
];

const WHEELS = {
  WheelFrontL: { front: true }, WheelFrontR: { front: true },
  WheelRearL: { front: false }, WheelRearR: { front: false },
};

export async function buildHeroCar(THREE, opts = {}) {
  const url = opts.url || './car-concept.glb';
  const norm = (c) => (typeof c === 'string' && c[0] !== '#') ? '#' + c : c;
  let paintSpec = { color: opts.paint === undefined ? PRESETS[0].color : norm(opts.paint),
                    metalness: 0.55, roughness: 0.22 };
  if (paintSpec.color && typeof paintSpec.color === 'object') {
    paintSpec = { color: paintSpec.color.color, metalness: paintSpec.color.metalness ?? 0.55,
                  roughness: paintSpec.color.roughness ?? 0.22 };
  }
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

  const loader = new GLTFLoader();
  if (opts.draco !== false) {
    // decoder files sit next to the page: no CDN, nothing outside this folder
    const draco = new DRACOLoader();
    draco.setDecoderPath(opts.decoderPath || './');
    loader.setDRACOLoader(draco);
  }
  const gltf = await new Promise((resolve, reject) => {
    loader.load(url, resolve, e => {
      if (onProgress && e && e.total) onProgress(e.loaded / e.total);
    }, reject);
  });

  const root = gltf.scene;
  root.updateMatrixWorld(true);

  // ---------------------------------------------------------------- materials
  const canvasTex = (draw, w = 512, h = 256) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const plateTex = canvasTex((c, w, h) => {
    c.fillStyle = '#eceae4'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#22242a'; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#16181d';
    c.font = 'bold ' + Math.round(h * 0.52) + 'px system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('DARB', w / 2, h * 0.53);
  }, 512, 192);
  const sidewallTex = canvasTex((c, w, h) => {
    c.fillStyle = '#141518'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = 'rgba(255,255,255,' + (0.012 + (i % 3) * 0.006) + ')';
      c.fillRect(0, (i / 40) * h, w, 2);
    }
  }, 256, 256);

  const flatNormal = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, 8, 8);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  })();

  const paintMats = [];
  const replaced = new Map();
  const plateMap = (() => {
    let found = null;
    root.traverse(o => {
      if (found || !o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if (m && (m.name || '').toLowerCase().indexOf('license') === 0) found = m.map || null;
    });
    return found;
  })();
  function swap(m) {
    if (!m) return m;
    if (replaced.has(m.uuid)) return replaced.get(m.uuid);
    let out = m;
    const n = (m.name || '').toLowerCase();
    if (n.startsWith('paint')) {
      m.color = new THREE.Color(paintSpec.color);
      m.metalness = paintSpec.metalness; m.roughness = paintSpec.roughness;
      m.clearcoat = 1.0; m.clearcoatRoughness = 0.06;
      m.envMapIntensity = 1.05;
      if (m.normalMap) m.normalMap = null;
      if (m.roughnessMap) m.roughnessMap = null;
      m.needsUpdate = true;
      if ('iridescence' in m) m.iridescence = 0;
      paintMats.push(m);
    } else if (n === 'glass') {
      out = new THREE.MeshPhysicalMaterial({
        color: 0x0d1218, metalness: 0.05, roughness: 0.06,
        transparent: true, opacity: 0.34, envMapIntensity: 1.9,
        clearcoat: 1.0, clearcoatRoughness: 0.03, side: THREE.DoubleSide,
        depthWrite: false,
      });
      out.name = 'Glass';
    } else if (n.indexOf('license') === 0) {
      out = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.55, metalness: 0.0 });
      out.name = 'License';
    } else if (n.indexOf('tireside') === 0) {
      const painted = (tex, rects, fill) => {
        try {
          if (!tex || !tex.image) return tex || null;
          const img = tex.image;
          const w = img.width || 1024, h = img.height || 1024;
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, w, h);
          g.fillStyle = fill;
          for (const r of rects) g.fillRect(r.u0 * w, (1 - r.v1) * h, (r.u1 - r.u0) * w, (r.v1 - r.v0) * h);
          const t = new THREE.CanvasTexture(c);
          if (tex.colorSpace) t.colorSpace = tex.colorSpace;
          t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
          t.anisotropy = 8; t.needsUpdate = true;
          return t;
        } catch (e) { console.error('painted failed', e && e.message); return tex; }
      };
      // rects are UV, v measured from the bottom of the texture
      const TEXT_TOP    = { u0: 0.04, u1: 0.96, v0: 0.87, v1: 1.0 };   // TREADWEAR / TRACTION / TEMPERATURE
      const TEXT_BOTTOM = { u0: 0.33, u1: 0.67, v0: 0.04, v1: 0.15 };   // mirrored EXTREMECONTACT on the inner face
      const KHRONOS     = { u0: 0.0,  u1: 0.08, v0: 0.33, v1: 0.72 };
      const DOT_LINE    = { u0: 0.05, u1: 0.15, v0: 0.33, v1: 0.62 };
      const COMMERCE    = { u0: 0.92, u1: 1.0,  v0: 0.38, v1: 0.68 };
      const ALL = [TEXT_TOP, TEXT_BOTTOM, KHRONOS, DOT_LINE, COMMERCE];
      out = new THREE.MeshStandardMaterial({
        map: painted(m.map, ALL, '#121316'),
        normalMap: painted(m.normalMap, ALL, 'rgb(128,128,255)'),
        roughness: 0.9, metalness: 0.0,
      });
      out.name = 'TyreSide';
    } else if (n.indexOf('tiretread') === 0) {
      out = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.95, metalness: 0.0 });
      out.name = 'TyreTread';
    }
    if (m.emissiveMap && m.emissiveMap === plateMap) {
      m.emissiveMap = null;
      if (m.emissive) m.emissive.setRGB(0, 0, 0);
      m.needsUpdate = true;
    }
    replaced.set(m.uuid, out);
    return out;
  }
  root.traverse(o => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    o.castShadow = true; o.receiveShadow = true;
  });

  // ---------------------------------------------------------------- wheel rigs
  const group = new THREE.Group();
  group.name = 'heroCar';
  // the source model's floor is 0.159 m below its origin: lift it onto the ground
  group.position.y = 0.159;
  const rigs = [];
  for (const [name, info] of Object.entries(WHEELS)) {
    const node = root.getObjectByName(name);
    if (!node) continue;
    const parent = node.parent;
    const steer = new THREE.Group();
    steer.name = name + '_steer';
    steer.position.copy(node.position);
    const spin = new THREE.Group();
    spin.name = name + '_spin';
    steer.add(spin);
    parent.add(steer);
    node.position.set(0, 0, 0);
    spin.add(node);
    rigs.push({ steer, spin, front: info.front });
  }
  root.updateMatrixWorld(true);

  // ------------------------------------------------- merge meshes by material
  const wheelRoots = rigs.map(r => r.steer);
  const inWheel = (o) => {
    let p = o;
    while (p) { if (wheelRoots.indexOf(p) !== -1) return true; p = p.parent; }
    return false;
  };
  const collect = (node) => { const out = []; node.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
  function mergeGroup(list, container) {
    const byMat = new Map();
    for (const m of list) {
      if (!m.material || Array.isArray(m.material)) continue;
      const key = m.material.uuid;
      if (!byMat.has(key)) byMat.set(key, []);
      byMat.get(key).push(m);
    }
    for (const [, arr] of byMat) {
      if (arr.length < 2) continue;
      const geos = [];
      for (const m of arr) {
        m.updateMatrixWorld(true);
        const src = m.geometry;
        const pos = src.attributes.position;
        if (!pos) continue;
        const n = pos.count;
        const p = new Float32Array(n * 3);
        const nm = new Float32Array(n * 3);
        const uv = new Float32Array(n * 2);
        const v = new THREE.Vector3();
        const nmMat = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
          if (src.attributes.normal) {
            v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nmMat).normalize();
          } else { v.set(0, 1, 0); }
          nm[i * 3] = v.x; nm[i * 3 + 1] = v.y; nm[i * 3 + 2] = v.z;
          if (src.attributes.uv) { uv[i * 2] = src.attributes.uv.getX(i); uv[i * 2 + 1] = src.attributes.uv.getY(i); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(p, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nm, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        const idxSrc = src.index;
        // a mirrored node (negative determinant) flips winding once its transform is baked in
        const flip = m.matrixWorld.determinant() < 0;
        if (idxSrc) {
          const idx = new Uint32Array(idxSrc.count);
          for (let i = 0; i < idxSrc.count; i++) idx[i] = idxSrc.getX(i);
          if (flip) {
            for (let i = 0; i + 2 < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
          }
          g.setIndex(new THREE.BufferAttribute(idx, 1));
        } else {
          const idx = new Uint32Array(n);
          for (let i = 0; i < n; i++) idx[i] = i;
          g.setIndex(new THREE.BufferAttribute(idx, 1));
        }
        geos.push(g);
      }
      if (!geos.length) continue;
      let merged = null;
      try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
      if (!merged) { geos.forEach(g => g.dispose()); continue; }
      let mat = arr[0].material;
      if (mat) {
        mat = mat.clone();
        mat.side = THREE.DoubleSide;
        if ('vertexColors' in mat) mat.vertexColors = false;
        if (mat.aoMap) mat.aoMap = null;
        if (mat.lightMap) mat.lightMap = null;
        if (mat.bumpMap) mat.bumpMap = null;
        if (mat.displacementMap) mat.displacementMap = null;
        mat.needsUpdate = true;
      }
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      container.add(mesh);
      for (const m of arr) { m.removeFromParent(); }
      geos.forEach(g => g.dispose());
    }
  }
  const staticMeshes = [];
  root.traverse(o => { if (o.isMesh && !inWheel(o)) staticMeshes.push(o); });
  const holder = new THREE.Group();
  holder.name = 'body';
  group.add(holder);
  group.updateMatrixWorld(true);
  for (const r of rigs) group.attach(r.steer);   // keep the world transform (the model root is rotated)
  group.updateMatrixWorld(true);
  if (opts.merge) mergeGroup(staticMeshes, holder);
  // anything the merge did not absorb stays inside the model root, which keeps
  // its own transform: add the root itself so nothing is re-parented twice.
  group.add(root);
  group.updateMatrixWorld(true);
  // ---------------------------------------------------------------- wheel arch liners
  // the model's wheel wells are hollow black; a dark grey inner shell reads as a liner
  {
    const linerMat = new THREE.MeshStandardMaterial({
      color: 0x8b9096, roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide,
      emissive: 0x15171a,
    });
    const mkGeo = (rad) => {
      const g = new THREE.CylinderGeometry(rad, rad, 0.16, 28, 1, true, -Math.PI / 4, Math.PI / 2);
      g.rotateZ(Math.PI / 2);   // axis along X, shell on top
      return g;
    };
    const geoFront = mkGeo(0.435), geoRear = mkGeo(0.415);
    for (const r of rigs) {
      const liner = new THREE.Mesh(r.front ? geoFront : geoRear, linerMat);
      liner.name = 'archLiner';
      liner.position.copy(r.steer.position);
      liner.position.y += 0.0;
      liner.position.x -= Math.sign(liner.position.x) * 0.055;   // pull it inboard, clear of the fender skin
      liner.scale.set(1, 0.96, 1);
      liner.castShadow = false; liner.receiveShadow = true;
      group.add(liner);
    }
  }

  // ---------------------------------------------------------------- contact shadow
  const shadowTex = canvasTex((c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.42, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.72, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, 256, 256);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.9, 2.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.006;
  shadow.renderOrder = 1;
  group.add(shadow);

  let triangles = 0, draws = 0;
  group.traverse(o => {
    if (o.isMesh && o.geometry) {
      const g = o.geometry;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
      draws += 1;
    }
  });

  const RADIUS = 0.345;
  let spinAngle = 0;
  function update(dt, speed, steer) {
    dt = Math.min(dt || 0, 0.1);
    const v = speed || 0;
    spinAngle += (v * dt) / RADIUS;
    for (const r of rigs) {
      r.spin.rotation.x = spinAngle;
      if (r.front) r.steer.rotation.y = Math.max(-0.6, Math.min(0.6, steer || 0));
    }
    shadow.material.opacity = 0.9 - Math.min(0.15, Math.abs(v) * 0.004);
  }
  update(0, 0, 0);

  // repaint without rebuilding: touches only the paint materials
  function setPaint(spec) {
    let color, metalness, roughness;
    if (spec && typeof spec === 'object') {
      color = spec.color; metalness = spec.metalness; roughness = spec.roughness;
    } else { color = spec; }
    if (color === undefined || color === null) return;
    const c = new THREE.Color(norm(color));
    // merged meshes hold cloned materials, so collect paint from the live graph
    const targets = new Set(paintMats);
    group.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if ((m.name || '').toLowerCase().startsWith('paint')) targets.add(m);
    });
    for (const m of targets) {
      m.color.copy(c);
      if (metalness !== undefined) m.metalness = metalness;
      if (roughness !== undefined) m.roughness = roughness;
      m.needsUpdate = true;
    }
  }

  group.setPaint = setPaint;

  return {
    group, update, setPaint,
    materials: { paint: paintMats },
    stats: { triangles: Math.round(triangles), drawCalls: draws },
    rigs,
  };
}
