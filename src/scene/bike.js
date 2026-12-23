import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { REST, RADIUS, P, INTRO } from './params.js';
import { FINISHES } from './finishes.js';

export const uniforms = {
  uHead: { value: 0 },
  uTail: { value: 0 },
  uPaint: { value: new THREE.Color(FINISHES.graphite.color) },
  uPaintMR: { value: new THREE.Vector2(FINISHES.graphite.metal, FINISHES.graphite.rough) },
  uBodyInv: { value: new THREE.Matrix4() },
};

// The generated body texture carries paint, seat and lamps in one map. The metal channel separates paint
// from seat, position plus colour isolates the lamps, so one material can be repainted and switched on.
function patchBody(mat) {
  const m = new THREE.MeshPhysicalMaterial({
    map: mat.map,
    normalMap: mat.normalMap,
    roughnessMap: mat.roughnessMap,
    metalnessMap: mat.metalnessMap,
    roughness: 1,
    metalness: 1,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uBodyInv; varying vec3 vB;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvB = (uBodyInv * modelMatrix * vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uHead,uTail; uniform vec3 uPaint; uniform vec2 uPaintMR; varying vec3 vB; float gPaint; float gHead; float gTail;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 tex = diffuseColor.rgb;
        float lum = dot(tex, vec3(.3,.59,.11));
        float metal = texture2D(metalnessMap, vMetalnessMapUv).b;
        gHead = smoothstep(.5,.56,vB.x) * smoothstep(-.085,-.06,vB.y) * smoothstep(.012,-.008,vB.y) * smoothstep(.34,.6,lum) * smoothstep(-.01,.012,tex.b-tex.r);
        gTail = smoothstep(-.55,-.62,vB.x) * smoothstep(.12,.3,tex.r-tex.g);
        gPaint = smoothstep(.55,.8,metal) * (1.-gHead) * (1.-gTail);
        vec3 paint = uPaint * mix(.42, 1., smoothstep(.004,.16,lum));
        diffuseColor.rgb = mix(tex*.55, paint, gPaint);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(max(roughnessFactor,.55), uPaintMR.y, gPaint);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor*.2, uPaintMR.x, gPaint);')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.86,.93,1.) * gHead * uHead * 9.;
        totalEmissiveRadiance += vec3(1.,.035,.02) * gTail * uTail * 7.;`,
      );
  };
  return m;
}

// Machined cooling fins laid over the battery's side panels, crisper than the scanned relief underneath.
function buildFins() {
  const group = new THREE.Group();
  const count = 21;
  const width = 0.236;
  const height = 0.306;
  const pitch = width / count;
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(width + 0.012, height + 0.012, 0.314, 2, 0.003),
    new THREE.MeshStandardMaterial({ color: 0x1b1e22, metalness: 0.85, roughness: 0.55 }),
  );
  plate.position.y = -0.005;
  const fins = new THREE.InstancedMesh(
    new RoundedBoxGeometry(pitch * 0.46, height, 0.34, 3, 0.0024),
    new THREE.MeshStandardMaterial({ color: 0xb4bac2, metalness: 1, roughness: 0.36 }),
    count,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) fins.setMatrixAt(i, m.makeTranslation((i - (count - 1) / 2) * pitch, -0.005, 0));
  for (const o of [plate, fins]) {
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    group.add(o);
  }
  return group;
}

export async function loadBike(manager, maxAniso) {
  const loader = new GLTFLoader(manager);
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/bike.glb`);
  const root = new THREE.Group();
  const pivots = {};

  gltf.scene.updateMatrixWorld(true);
  for (const [name, rest] of Object.entries(REST)) {
    const node = gltf.scene.getObjectByName(name);
    if (!node) continue;
    const pivot = new THREE.Group();
    pivot.position.set(...rest);
    pivot.updateMatrixWorld(true);
    pivot.attach(node);
    root.add(pivot);
    const roll = new THREE.Group(); // wheels and motor spin inside their pivot
    pivot.add(roll);
    roll.attach(node);
    if (name === 'battery') roll.add(buildFins());
    pivots[name] = { pivot, roll };
    node.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      const m = o.material;
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = maxAniso;
      if (name === 'body') o.material = patchBody(m);
      else if (name.startsWith('wheel')) {
        m.color.set(0.62, 0.64, 0.68);
        m.envMapIntensity = 1.15;
      } else if (name === 'battery') {
        m.color.set(0.8, 0.83, 0.88);
        m.normalScale.set(0.6, 0.6);
        m.roughness = 1.35;
      } else if (name === 'chassis') {
        m.color.set(0.86, 0.88, 0.92);
        m.normalScale.set(0.8, 0.8);
        m.roughness = 1.35; // calms sparkle on thin edges
      }
    });
  }
  return { root, pivots };
}

export function poseBike({ root, pivots }, travel) {
  for (const [name, { pivot, roll }] of Object.entries(pivots)) {
    const r = REST[name];
    const a = P.parts[name];
    const i = INTRO[name];
    pivot.position.set(r[0] + a.x + i.x, r[1] + a.y + i.y, r[2] + a.z + i.z);
    pivot.rotation.set(a.rx + i.rx, a.ry + i.ry, a.rz + i.rz);
    if (RADIUS[name]) roll.rotation.z = -(travel + P.spin + a.x) / RADIUS[name];
    if (name === 'motor') roll.rotation.z = -P.motorSpin;
  }
  root.position.y = P.lift;
  root.rotation.x = P.lean;
  uniforms.uHead.value = P.head;
  uniforms.uTail.value = P.tail;
  if (pivots.body) {
    pivots.body.pivot.updateWorldMatrix(true, false);
    uniforms.uBodyInv.value.copy(pivots.body.pivot.matrixWorld).invert();
  }
}

export function setFinish(key, gsap, instant = false) {
  const f = FINISHES[key];
  const c = new THREE.Color(f.color);
  gsap.to(uniforms.uPaint.value, { r: c.r, g: c.g, b: c.b, duration: instant ? 0 : 0.7, ease: 'power2.out' });
  gsap.to(uniforms.uPaintMR.value, { x: f.metal, y: f.rough, duration: instant ? 0 : 0.7 });
}

