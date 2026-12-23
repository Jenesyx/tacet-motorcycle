import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beamGLSL, fogGLSL } from './ground.js';

const noiseGLSL = /* glsl */ `
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`;

// --- distant ridgeline ----------------------------------------------------
export function buildRidge(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.repeat.set(3, 1);
  tex.offset.set(0.02, 0);
  const R = 380;
  const h = ((2 * Math.PI * R) / 3) * (tex.image.height / tex.image.width);
  const geo = new THREE.CylinderGeometry(R, R, h, 96, 1, true);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: tex }, uA: { value: 0 }, uFog: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vU; varying float vY; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D t; uniform float uA; uniform vec3 uFog; varying vec2 vU; varying float vY;
      void main(){
        float x = vU.x*3.; float k = mod(x,2.); k = k>1. ? 2.-k : k;
        vec3 c = pow(texture2D(t, vec2(k, vU.y)).rgb, vec3(2.2));
        c *= 1.25;
        c = mix(uFog, c, smoothstep(-2., 20., vY));
        gl_FragColor = vec4(c, uA);
      }`,
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1, 1);
  tex.offset.set(0, 0);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = h * 0.5 - h * 0.475;
  m.rotation.y = Math.PI * 0.93;
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

// --- low hills either side ------------------------------------------------
export function buildTerrain(shared) {
  const geo = new THREE.PlaneGeometry(320, 180, 200, 100).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      uniform float uOffset, uRoad; varying vec3 vW; varying float vN;
      ${noiseGLSL}
      float height(vec2 p){
        float side = smoothstep(7., 34., abs(p.y+1.9));
        float n = vn(p*.021)*1. + vn(p*.055)*.42 + vn(p*.19)*.12;
        float bank = smoothstep(4.4, 8.5, abs(p.y+1.9))*.55*vn(p*.35);
        return side*pow(n,1.7)*19. + bank - .12;
      }
      void main(){
        float cell = 1.6;
        vec3 q = position; q.x += 95.;
        float wx = q.x - mod(uOffset, cell);
        vec2 n = vec2(wx + uOffset, q.z);
        float h = height(n);
        float e = 1.2;
        vec3 nor = normalize(vec3(height(n-vec2(e,0.))-height(n+vec2(e,0.)), 2.*e, height(n-vec2(0.,e))-height(n+vec2(0.,e))));
        vN = nor.y*.5 + nor.x*-.35 + .5;
        vec4 w = vec4(wx, h, q.z, 1.);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uRoad, uDusk, uOffset; varying vec3 vW; varying float vN;
      ${beamGLSL} ${fogGLSL} ${noiseGLSL}
      void main(){
        if (uRoad < .01) discard;
        float g = vn(vec2(vW.x+uOffset, vW.z)*1.3)*.6 + vn(vec2(vW.x+uOffset, vW.z)*4.7)*.4;
        vec3 a = mix(vec3(.020,.022,.021), vec3(.045,.046,.040), g);
        vec3 c = a * (uDusk*vec3(.22,.30,.42)*(.35+vN) + headlight(vW)*vec3(.8,.86,.9)*.5);
        float d = length(cameraPosition - vW);
        float f = fogAmount(d);
        gl_FragColor = vec4(mix(c, uFog, f), 1.);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

// --- posts and rail -------------------------------------------------------
export function buildRoadside(shared) {
  const group = new THREE.Group();
  const box = (w, h, d, x, y, z, lit) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    g.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(lit), 1));
    return g;
  };
  const material = () =>
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uSpan: { value: 160 } },
      vertexShader: /* glsl */ `
        attribute float aLit; uniform float uOffset, uSpan; varying float vL; varying vec3 vW; varying vec3 vN;
        void main(){
          vec4 w = vec4(position,1.);
          #ifdef USE_INSTANCING
            w = instanceMatrix * w;
            float bx = instanceMatrix[3][0];
            w.x += mod(bx - uOffset, uSpan) - 22. - bx;
          #endif
          vL = aLit; vW = w.xyz; vN = normal;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uRoad, uDusk; varying float vL; varying vec3 vW; varying vec3 vN;
        ${beamGLSL} ${fogGLSL}
        void main(){
          if (uRoad < .01) discard;
          float H = headlight(vW);
          vec3 a = vec3(.34,.35,.36);
          vec3 c = a*(uDusk*vec3(.12,.17,.24)*(.5+.6*vN.y) + H*.42*(.35+.65*abs(vN.x)+.4*abs(vN.z)));
          if (vL > .5) c = (vL > 1.5 ? vec3(1.,.42,.12) : vec3(.9,.95,1.)) * (.02 + H*2.6);
          float d = length(cameraPosition - vW);
          gl_FragColor = vec4(mix(c, uFog, fogAmount(d)), 1.);
        }`,
    });

  const make = (geo, step, z, count) => {
    const im = new THREE.InstancedMesh(geo, material(), count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) im.setMatrixAt(i, m.makeTranslation(i * step, 0, z));
    im.material.uniforms.uSpan.value = count * step;
    im.frustumCulled = false;
    group.add(im);
  };
  const right = mergeGeometries([box(0.1, 0.95, 0.12, 0, 0.45, 0, 0), box(0.02, 0.14, 0.07, -0.055, 0.8, 0, 1)]);
  const left = mergeGeometries([box(0.12, 0.85, 0.14, 0, 0.4, 0, 0), box(0.02, 0.09, 0.09, -0.07, 0.68, 0.1, 2)]);
  make(right, 14, 3.1, 14);
  make(left, 4, -6.75, 48);
  // the rail is uniform along its length, so it can stay still while posts pass
  const rail = new THREE.Mesh(
    mergeGeometries([box(260, 0.1, 0.05, 90, 0.72, -6.62, 0), box(260, 0.1, 0.05, 90, 0.56, -6.62, 0), box(260, 0.06, 0.025, 90, 0.64, -6.64, 0)]),
    material(),
  );
  rail.frustumCulled = false;
  group.add(rail);
  return group;
}

// --- dust in the studio, mist on the road ----------------------------------
export function buildDust(shared, count) {
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(count * 3);
  const r = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    p[i * 3] = Math.random() * 16 - 6;
    p[i * 3 + 1] = Math.random() * 3.2;
    p[i * 3 + 2] = Math.random() * 7 - 3.5;
    r[i] = Math.random();
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('r', new THREE.BufferAttribute(r, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uTime: { value: 0 }, uPx: { value: 1 }, uDust: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float r; uniform float uTime, uPx, uOffset, uDust, uKeyD, uDusk; varying float vA;
      ${beamGLSL}
      void main(){
        vec3 q = position;
        q.x = mod(q.x + 6. - uOffset*(.55+.3*r) , 16.) - 6.;
        q.y = mod(q.y + uTime*(.018+.03*r), 3.2);
        q.z += sin(uTime*.21 + r*40.)*.16;
        vec4 mv = viewMatrix * vec4(q,1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (.5 + r*r*1.1) * 4.6 / -mv.z;
        float lit = headlight(q)*.55*(1.-smoothstep(.7,2.4,q.y));
        vA = uDust * (.10*uKeyD + lit) * smoothstep(.2,1.2,-mv.z);
      }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(.8,.88,1.)*vA*smoothstep(.5,.0,d), 1.); }`,
  });
  const m = new THREE.Points(g, mat);
  m.frustumCulled = false;
  return m;
}

// --- headlight beam, flares -------------------------------------------------
export function buildBeam(shared) {
  // a sheet that always turns its flat side to the camera, with a gaussian cross-section
  const g = new THREE.PlaneGeometry(1, 2, 24, 1);
  g.translate(0.5, 0, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uHead: shared.uHead, uHeadPos: shared.uHeadPos },
    vertexShader: /* glsl */ `
      uniform vec3 uHeadPos; varying vec3 vP; varying float vF;
      void main(){
        vec3 axis = normalize(vec3(1., -.05, 0.));
        float u = position.x;
        vec3 c = uHeadPos + axis * u * 10.;
        vec3 view = normalize(cameraPosition - c);
        vec3 side = cross(axis, view);
        vF = length(side);
        vec3 w = c + side / max(vF, .001) * position.y * (.05 + u*1.5);
        vP = w - uHeadPos;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uHead; varying vec3 vP; varying float vF;
      void main(){
        // measured per pixel, so the sheet's triangles never show
        vec3 axis = normalize(vec3(1., -.05, 0.));
        float x = dot(vP, axis);
        float u = clamp(x/10., 0., 1.);
        float v = length(vP - axis*x) / (.05 + u*1.5);
        float across = exp(-v*v*7.) * smoothstep(1., .6, v);
        float along = pow(1.-u, 1.6) / (1. + u*9.);
        float a = across * along * smoothstep(0., .012, u) * smoothstep(.12, .7, vF) * .34 * uHead;
        gl_FragColor = vec4(vec3(.72,.84,1.)*a, 1.);
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

export function buildFlare(color, w, h) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv-.5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'uniform vec3 uC; uniform float uA; varying vec2 vU; void main(){ float s = exp(-pow(vU.y*26.,2.))*exp(-abs(vU.x)*9.); float c = exp(-dot(vU*vec2(7.,3.2),vU*vec2(7.,3.2))*3.); float e = smoothstep(.5,.3,abs(vU.x))*smoothstep(.5,.3,abs(vU.y)); gl_FragColor = vec4(uC*(s*.55+c*.5)*uA*e,1.); }',
    }),
  );
  m.renderOrder = 20;
  return m;
}

// --- backdrop: giant wordmark and studio glow, parallax counter layer --------
export function buildBackdrop() {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const x = c.getContext('2d');
  const draw = () => {
    x.clearRect(0, 0, 2048, 512);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.fontStretch = 'ultra-expanded';
    let s = 480;
    x.font = `800 ${s}px "Mona Sans Variable"`;
    s = (s * 1960) / x.measureText('TACET').width;
    s = Math.min(s, 560);
    x.font = `800 ${s}px "Mona Sans Variable"`;
    x.fillText('TACET', 1024, 256 + s * 0.36);
  };
  draw();
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  const word = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: tex }, uA: { value: 1 } },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D t; uniform float uA; varying vec2 vU; void main(){ float a = texture2D(t,vU).a; vec3 c = mix(vec3(.012,.014,.017), vec3(.062,.069,.08), smoothstep(.15,.95,vU.y)); gl_FragColor = vec4(c, a*uA); }',
    }),
  );
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uA: { value: 1 } },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uA; varying vec2 vU; void main(){ float d = length(vU*vec2(1.,1.25)); float a = pow(smoothstep(.5,.0,d),2.2); gl_FragColor = vec4(vec3(.115,.135,.165)*a*uA, a*uA*.9); }',
    }),
  );
  glow.renderOrder = -9;
  word.renderOrder = -8;
  group.add(glow, word);
  return { group, word, glow, redraw: () => { draw(); tex.needsUpdate = true; } };
}
