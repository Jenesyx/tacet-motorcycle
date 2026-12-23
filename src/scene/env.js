import * as THREE from 'three';

// Two light setups baked to PMREM: a black studio with strip softboxes, and a cold dusk sky.

function strip(scene, w, h, pos, look, color, power) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
  );
  m.position.set(...pos);
  m.lookAt(...look);
  scene.add(m);
}

function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x050608);
  const o = [0, 0.4, 0];
  strip(s, 9, 1.1, [0, 5.2, 0.6], o, 0xf4f7ff, 6.2); // long overhead bank, draws the highlight along the tank
  strip(s, 7, 0.35, [0.5, 3.2, 4.6], o, 0xffffff, 6); // camera-side strip
  strip(s, 6, 0.5, [-1, 2.6, -5], o, 0xcfe0ff, 6); // back rim
  strip(s, 0.6, 4.2, [6, 1.8, 1.4], o, 0xeaf1ff, 5); // nose
  strip(s, 0.5, 3.4, [-6, 1.6, -1], o, 0xffc7a2, 2.6); // warm kick on the tail
  strip(s, 12, 1.2, [0, -1.6, 3.4], o, 0x1b2027, 1.2);
  return s;
}

function dusk() {
  const s = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 32, 24);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v;
      void main(){
        float h = v.y;
        vec3 top = vec3(.018,.03,.052), mid = vec3(.075,.115,.17), band = vec3(.46,.55,.66);
        vec3 c = mix(mid, top, smoothstep(.05,.7,h));
        c += band * exp(-pow((h-.06)/.075,2.)) * (.55+.65*smoothstep(-.2,1.,v.x));
        c = mix(vec3(.006,.008,.011), c, smoothstep(-.03,.04,h));
        gl_FragColor = vec4(c*1.7,1.);
      }`,
  });
  s.add(new THREE.Mesh(g, m));
  return s;
}

export function buildEnvironments(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const a = pmrem.fromScene(studio(), 0.015, 0.1, 50).texture;
  const b = pmrem.fromScene(dusk(), 0.01, 0.1, 50).texture;
  pmrem.dispose();
  return { studio: a, dusk: b };
}
