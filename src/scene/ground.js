import * as THREE from 'three';

// One floor for the whole film. It starts as a black studio floor and becomes wet asphalt.
// Reflections: scene rendered from a mirrored camera into a mip-mapped target, then sampled at a
// blur level that grows with surface roughness.

export const HEAD_POS = new THREE.Vector3(0.74, 0.775, 0);

export const beamGLSL = /* glsl */ `
  uniform float uHead; uniform vec3 uHeadPos;
  // light arriving from the headlight at world point p
  float headlight(vec3 p){
    vec3 v = p - uHeadPos;
    float ahead = smoothstep(.15, 2.4, v.x);
    float ang = abs(atan(v.z, max(v.x,.001)));
    float spread = smoothstep(.62, .08, ang);
    float hot = smoothstep(.2, .0, ang) * smoothstep(1.5, 5., v.x);
    float d = length(v);
    return uHead * ahead * (spread*.8 + hot*1.1) * 5.5 / (1. + d*d*.018);
  }`;

export const fogGLSL = /* glsl */ `
  uniform vec3 uFog; uniform float uFogD;
  float fogAmount(float d){ return 1. - exp(-pow(d*uFogD, 1.5)); }`;

function noiseTexture() {
  const n = 512;
  const data = new Uint8Array(n * n * 4);
  // tileable value noise in four octaves; r = broad patches, g = grain, b = speckle
  const grid = (size, seed) => {
    const g = new Float32Array(size * size);
    let s = seed;
    for (let i = 0; i < g.length; i++) {
      s = (s * 16807) % 2147483647;
      g[i] = s / 2147483647;
    }
    return (x, y) => {
      const fx = (x / n) * size;
      const fy = (y / n) * size;
      const x0 = Math.floor(fx) % size;
      const y0 = Math.floor(fy) % size;
      const x1 = (x0 + 1) % size;
      const y1 = (y0 + 1) % size;
      let tx = fx - Math.floor(fx);
      let ty = fy - Math.floor(fy);
      tx = tx * tx * (3 - 2 * tx);
      ty = ty * ty * (3 - 2 * ty);
      return (g[y0 * size + x0] * (1 - tx) + g[y0 * size + x1] * tx) * (1 - ty) + (g[y1 * size + x0] * (1 - tx) + g[y1 * size + x1] * tx) * ty;
    };
  };
  const a = grid(8, 11);
  const b = grid(16, 23);
  const c = grid(64, 37);
  const d = grid(256, 53);
  const e = grid(512, 71);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      data[i] = 255 * (a(x, y) * 0.55 + b(x, y) * 0.3 + c(x, y) * 0.15);
      data[i + 1] = 255 * (d(x, y) * 0.6 + e(x, y) * 0.4);
      data[i + 2] = 255 * e(x, y);
      data[i + 3] = 255;
    }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function buildGround(shared, reflections) {
  const target = new THREE.WebGLRenderTarget(reflections ? 1024 : 4, reflections ? 1024 : 4, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    samples: 0,
  });
  const u = {
    ...shared,
    tRefl: { value: target.texture },
    uRefl: { value: reflections ? 1 : 0 },
    tNoise: { value: noiseTexture() },
    uTex: { value: new THREE.Matrix4() },
    uKey: { value: 1 },
    uTail: { value: 0 },
    uLift: { value: 0 },
    uRear: { value: 1 },
    uFront: { value: 1 },
    uBlock: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform mat4 uTex; varying vec3 vW; varying vec4 vR;
      void main(){
        vec4 w = modelMatrix * vec4(position,1.);
        vW = w.xyz; vR = uTex * w;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tRefl, tNoise;
      uniform float uRefl, uKey, uRoad, uOffset, uTail, uLift, uRear, uFront, uBlock, uDusk, uSpeed;
      varying vec3 vW; varying vec4 vR;
      ${beamGLSL}
      ${fogGLSL}
      float line(float z, float c, float w){ float aa = fwidth(z)*1.2+.004; return smoothstep(w+aa, w-aa, abs(z-c)); }
      void main(){
        vec2 p = vec2(vW.x + uOffset, vW.z);
        float d = length(cameraPosition - vW);
        vec3 V = normalize(cameraPosition - vW);

        float broad = texture2D(tNoise, p*.045).r;
        float patchN = texture2D(tNoise, p*vec2(.02,.11)+.3).r;
        float grain = texture2D(tNoise, p*.9).g;
        float fine = texture2D(tNoise, p*2.7).b;

        // --- surface -------------------------------------------------------
        float onRoad = smoothstep(2.25, 2.05, vW.z) * smoothstep(-6.05, -5.85, vW.z);
        vec3 studioA = vec3(.020,.021,.024);
        vec3 asphalt = vec3(.052,.054,.058) * (.55 + .9*grain) * (.75+.5*broad);
        vec3 verge = vec3(.030,.031,.028) * (.4 + 1.3*fine);
        vec3 roadA = mix(verge, asphalt, onRoad);

        // lane paint, dashes smear with speed
        float s = fract(p.x/9.);
        float smear = .012 + clamp(uSpeed*.0035,0.,.16);
        float dash = smoothstep(.0, smear, s) * smoothstep(.36+smear, .36, s);
        float wear = .55 + .65*texture2D(tNoise, p*.35).r;
        float paint = line(vW.z, -1.9, .065) * dash + line(vW.z, 1.88, .06) + line(vW.z, -5.7, .06);
        roadA = mix(roadA, vec3(.62,.63,.62)*wear, clamp(paint,0.,1.)*onRoad);
        vec3 alb = mix(studioA, roadA, uRoad);

        // --- light ---------------------------------------------------------
        float r2 = dot(vW.xz*vec2(.62,.8), vW.xz*vec2(.62,.8));
        vec3 light = vec3(.95,.98,1.05) * uKey * 1.9 * exp(-r2*.42);
        light += uDusk * vec3(.20,.27,.37) * 1.15;
        vec3 beam = vec3(.88,.94,1.) * headlight(vW);
        light += beam * (.75+.5*grain);
        vec3 tv = vW - vec3(-.72,.86,0.);
        light += vec3(1.,.05,.03) * uTail * .5 * exp(-dot(tv,tv)*1.5);

        // soft contact shadow under tyres and body
        float up = exp(-uLift*7.);
        vec2 q = vW.xz;
        float shR = exp(-dot((q-vec2(-.725,0.))*vec2(4.4,9.), (q-vec2(-.725,0.))*vec2(4.4,9.))) * uRear;
        float shF = exp(-dot((q-vec2( .725,0.))*vec2(4.8,12.), (q-vec2(.725,0.))*vec2(4.8,12.))) * uFront;
        float shB = exp(-dot(q*vec2(1.15,3.4), q*vec2(1.15,3.4))) * uBlock;
        float occ = (1.-.9*shR*up)*(1.-.9*shF*up)*(1.-.62*shB*mix(.5,1.,up));
        vec3 col = alb * light * occ;

        // --- reflection ----------------------------------------------------
        float wet = mix(.9, mix(.12, 1., smoothstep(.40,.66,patchN)) * onRoad, uRoad);
        float F = .035 + .965*pow(1.-clamp(V.y,0.,1.),5.);
        if (uRefl > .5) {
          vec2 ruv = vR.xy / vR.w;
          vec2 bump = vec2(grain-.5, fine-.5) * mix(.006,.03,uRoad);
          float lod = mix(2.1, mix(4.6,2.2,wet), uRoad);
          vec3 R = textureLod(tRefl, ruv+bump, lod).rgb*.6 + textureLod(tRefl, ruv+bump*1.7, lod+1.4).rgb*.4;
          R = min(R, vec3(6.));
          col += R * wet * mix(.20+F*.9, F*1.35+.10, uRoad) * mix(1.,occ,.7);
        } else {
          col += vec3(.10,.14,.19)*F*wet*uDusk*.6;
        }

        float f = fogAmount(d);
        float edge = 1. - smoothstep(1.6, 6.5, length(vW.xz));
        gl_FragColor = vec4(mix(col, uFog, f*uRoad), mix(edge, 1., step(.5,uRoad)));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5; // after the backdrop, before dust and beams

  // mirrored camera ---------------------------------------------------------
  const vcam = new THREE.PerspectiveCamera();
  const look = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const up = new THREE.Vector3();
  const rot = new THREE.Matrix4();
  function reflect(renderer, scene, camera, hide) {
    if (!reflections) return;
    camera.updateMatrixWorld();
    pos.setFromMatrixPosition(camera.matrixWorld);
    rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rot).add(pos);
    up.set(0, 1, 0).applyMatrix4(rot);
    vcam.position.set(pos.x, -pos.y, pos.z);
    vcam.up.set(up.x, -up.y, up.z);
    vcam.lookAt(look.x, -look.y, look.z);
    vcam.updateMatrixWorld();
    vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert();
    vcam.projectionMatrix.copy(camera.projectionMatrix);
    vcam.projectionMatrix.elements[8] *= -1; // the mirrored view is flipped on x, so the lens shift flips too
    u.uTex.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(vcam.projectionMatrix)
      .multiply(vcam.matrixWorldInverse);
    const vis = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    mesh.visible = false;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, vcam);
    renderer.setRenderTarget(prev);
    renderer.shadowMap.autoUpdate = auto;
    mesh.visible = true;
    hide.forEach((o, i) => (o.visible = vis[i]));
  }
  return { mesh, u, reflect };
}
