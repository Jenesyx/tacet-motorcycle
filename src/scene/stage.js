import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { P, INTRO } from './params.js';
import { buildEnvironments } from './env.js';
import { loadBike, poseBike } from './bike.js';
import { buildGround, HEAD_POS } from './ground.js';
import { buildRidge, buildTerrain, buildRoadside, buildDust, buildBeam, buildFlare, buildBackdrop } from './world.js';
import { createTilt } from './tilt.js';

const clamp = THREE.MathUtils.clamp;
const PIVOT_Y = 0.55;

const Grade = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; varying vec2 vU;
    float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
    void main(){
      vec3 c = texture2D(tDiffuse,vU).rgb;
      vec2 q = vU-.5; float v = smoothstep(.95,.28,length(q*vec2(1.,.92)));
      c *= mix(.52,1.,v);
      float g = h(gl_FragCoord.xy*.731 + fract(uT)*61.)-.5;
      c += g*.028*(1.-.6*dot(c,vec3(.333)));
      gl_FragColor = vec4(c,1.);
    }`,
};

export async function createStage(canvas, { reduced, onProgress }) {
  const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, mobile ? 1.6 : 1.75);

  const scene = new THREE.Scene();
  const bg = new THREE.Color();
  scene.background = bg;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 1200);
  scene.add(camera);

  const env = buildEnvironments(renderer);

  // uniforms shared by every hand-written material
  const shared = {
    uHead: { value: 0 },
    uHeadPos: { value: HEAD_POS.clone() },
    uFog: { value: new THREE.Color() },
    uFogD: { value: 0.012 },
    uRoad: { value: 0 },
    uDusk: { value: 0 },
    uOffset: { value: 0 },
    uSpeed: { value: 0 },
    uKeyD: { value: 1 },
  };

  // ---- loading -------------------------------------------------------------
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_, a, b) => onProgress(clamp(a / b, 0, 1) * 0.92);
  const [bike, ridgeTex] = await Promise.all([
    loadBike(manager, renderer.capabilities.getMaxAnisotropy()),
    new THREE.TextureLoader(manager).loadAsync(`${import.meta.env.BASE_URL}img/ridge.webp`),
    document.fonts.load('800 120px "Mona Sans Variable"'),
  ]);

  // ---- scene graph ---------------------------------------------------------
  const tiltGroup = new THREE.Group();
  tiltGroup.position.y = PIVOT_Y;
  const holder = new THREE.Group();
  holder.position.y = -PIVOT_Y;
  tiltGroup.add(holder);
  holder.add(bike.root);
  scene.add(tiltGroup);

  const ground = buildGround(shared, !mobile);
  scene.add(ground.mesh);
  const ridge = buildRidge(ridgeTex);
  const terrain = buildTerrain(shared);
  const roadside = buildRoadside(shared);
  scene.add(ridge, terrain, roadside);
  const dust = buildDust(shared, mobile ? 260 : 620);
  scene.add(dust);

  const beam = buildBeam(shared);
  const headFlare = buildFlare(0xbfd6ff, 2.6, 1.1);
  const tailFlare = buildFlare(0xff2a18, 0.9, 0.5);
  scene.add(beam, headFlare, tailFlare);

  const backdrop = buildBackdrop();
  camera.add(backdrop.group);

  const key = new THREE.DirectionalLight(0xf2f6ff, 2.2);
  key.position.set(-1.6, 4.4, 2.6);
  key.castShadow = !mobile;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -1.9;
  key.shadow.camera.right = 1.9;
  key.shadow.camera.top = 1.9;
  key.shadow.camera.bottom = -1.6;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 9;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 5;
  scene.add(key, key.target);
  key.target.position.set(0, 0.5, 0);
  const rim = new THREE.DirectionalLight(0xbdd3ff, 1.6);
  rim.position.set(2.5, 2.2, -4);
  scene.add(rim);

  // ---- post ----------------------------------------------------------------
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.6, 1.5);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(Grade);
  composer.addPass(grade);

  // ---- sizing --------------------------------------------------------------
  let W = 1;
  let H = 1;
  function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    composer.setPixelRatio(dpr);
    composer.setSize(W, H);
    dust.material.uniforms.uPx.value = dpr * (H / 900) * 2.2;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const tilt = createTilt({ reduced });
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const fogStudio = new THREE.Color().setRGB(0.0021, 0.0024, 0.003);
  const fogRoad = new THREE.Color().setRGB(0.032, 0.048, 0.069);
  const skyRoad = new THREE.Color().setRGB(0.012, 0.021, 0.036);

  const state = { active: true, travel: 0, t: 0, frames: 0, slow: 0 };

  function placeCamera() {
    const c = P.cam;
    const aspect = W / H;
    const base = 1.6;
    let fov = c.fov;
    if (aspect < base) {
      const hf = Math.tan((c.fov * Math.PI) / 360) * base;
      const fit = (Math.atan(hf / aspect) * 360) / Math.PI;
      fov = THREE.MathUtils.lerp(c.fov, fit, aspect < 1 ? 0.8 : 1);
    }
    camera.fov = Math.min(fov, 74);
    camera.aspect = aspect;
    camPos.set(c.px, c.py, c.pz);
    look.set(c.tx, c.ty, c.tz);
    camera.position.copy(camPos);
    camera.lookAt(look);
    const wide = aspect > 1.05;
    const sx = wide ? c.sx : 0;
    const sy = wide ? c.sy : 0.15 + c.sy * 0.3;
    camera.setViewOffset(W, H, -sx * W, sy * H, W, H);
    camera.updateMatrixWorld();

    // backdrop fills the frame at a fixed distance behind the subject
    const dist = camPos.distanceTo(look) + 3.4;
    const vh = 2 * dist * Math.tan((camera.fov * Math.PI) / 360);
    const vw = vh * aspect;
    backdrop.group.position.z = -dist;
    const w = wide ? vw * 1.02 : vw * 1.04;
    backdrop.word.scale.set(w / 4, w / 4, 1);
    backdrop.word.position.set(wide ? -sx * vw : 0, vh * (wide ? 0.16 : 0.215), 0.05);
    backdrop.glow.scale.set(vw * 1.5, vh * 1.7, 1);
    backdrop.glow.position.set(wide ? 0 : 0, vh * 0.08, 0);
  }

  const hideInMirror = [backdrop.group, dust, headFlare, beam, tailFlare];

  function render(dt) {
    state.t += dt;
    state.travel += P.speed * dt;
    if (state.travel > 18000) state.travel -= 18000;

    placeCamera();
    tilt.update(dt, camera, tiltGroup, backdrop.group, P.tilt);
    poseBike(bike, state.travel);
    if (P.road > 0.5) {
      // suspension breathing at speed
      const s = Math.min(P.speed / 30, 1);
      bike.root.position.y += Math.sin(state.t * 9.1) * 0.0016 * s + Math.sin(state.t * 23) * 0.0007 * s;
      camera.position.y += Math.sin(state.t * 7.3) * 0.004 * s;
      camera.position.z += Math.sin(state.t * 1.1) * 0.02 * s;
      camera.updateMatrixWorld();
    }

    const introEnv = 1 - (INTRO.envHold ?? 0);
    const road = P.road;
    shared.uHead.value = P.head;
    shared.uRoad.value = road;
    shared.uDusk.value = road * P.env;
    shared.uOffset.value = state.travel;
    shared.uSpeed.value = P.speed;
    shared.uKeyD.value = P.key;
    shared.uFog.value.lerpColors(fogStudio, fogRoad, road * clamp(P.env, 0, 1));
    bg.lerpColors(fogStudio, skyRoad, road * clamp(P.env, 0, 1));
    ridge.material.uniforms.uA.value = road * clamp(P.env, 0, 1);
    ridge.material.uniforms.uFog.value.copy(shared.uFog.value);
    ridge.position.x = camera.position.x;
    ridge.position.z = camera.position.z;
    ridge.visible = terrain.visible = roadside.visible = road > 0.01;

    scene.environment = road > 0.5 ? env.dusk : env.studio;
    scene.environmentIntensity = P.env * introEnv * (road > 0.5 ? 1.25 : 1.1);
    key.intensity = P.key * introEnv * 0.6;
    rim.intensity = P.key * introEnv * 0.5 + road * P.env * 0.5;

    const g = ground.u;
    g.uKey.value = P.key * introEnv;
    g.uTail.value = P.tail;
    g.uLift.value = P.lift;
    const away = (n) => Math.exp(-(Math.abs(P.parts[n].x) + Math.abs(P.parts[n].y) + Math.abs(P.parts[n].z) + Math.abs(INTRO[n].y) + Math.abs(INTRO[n].x)) * 3);
    g.uRear.value = away('wheel_rear');
    g.uFront.value = away('wheel_front');
    g.uBlock.value = 0.55 + 0.45 * away('body');

    dust.material.uniforms.uTime.value = state.t;
    dust.material.uniforms.uDust.value = P.dust;

    backdrop.word.material.uniforms.uA.value = P.word * (1 - INTRO.wordHold);
    backdrop.glow.material.uniforms.uA.value = P.glow * (1 - INTRO.glowHold);
    backdrop.group.visible = P.word + P.glow > 0.01;

    beam.visible = P.head > 0.01;
    const facing = clamp(camera.position.clone().sub(HEAD_POS).normalize().x, 0, 1);
    headFlare.position.copy(HEAD_POS).x += 0.03;
    headFlare.quaternion.copy(camera.quaternion);
    headFlare.material.uniforms.uA.value = P.head * Math.pow(facing, 2.5) * 0.85;
    tailFlare.position.set(-0.735, 0.862, 0);
    tailFlare.quaternion.copy(camera.quaternion);
    tailFlare.material.uniforms.uA.value = P.tail * Math.pow(clamp(-camera.position.clone().sub(tailFlare.position).normalize().x, 0, 1), 1.5) * 0.7;

    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
    ground.reflect(renderer, scene, camera, hideInMirror);
    grade.uniforms.uT.value = state.t;
    composer.render(dt);
  }

  // drop resolution once if the machine cannot hold frame rate
  function watch(dt) {
    state.frames++;
    if (state.frames < 40 || document.hidden) return;
    state.slow = state.slow * 0.96 + (dt > 1 / 38 ? 1 : 0) * 0.04;
    if (state.slow > 0.7 && dpr > 0.9) {
      dpr = Math.max(0.85, dpr * 0.78);
      state.slow = 0;
      state.frames = 0;
      resize();
    }
  }

  renderer.compile(scene, camera);
  onProgress(1);
  return { renderer, scene, camera, render, watch, state, tilt, tiltGroup, backdrop, bike, ground, resize };
}
