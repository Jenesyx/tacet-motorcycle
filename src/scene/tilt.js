import * as THREE from 'three';

// Cursor depth. The object leans toward the pointer, the backdrop slides the other way,
// and both ease back to rest when the pointer leaves. Text never moves.

export function createTilt({ reduced }) {
  const target = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const enabled = fine && !reduced;

  if (enabled) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        target.x = (e.clientX / innerWidth) * 2 - 1;
        target.y = (e.clientY / innerHeight) * 2 - 1;
      },
      { passive: true },
    );
    const rest = () => {
      target.x = 0;
      target.y = 0;
    };
    document.documentElement.addEventListener('pointerleave', rest);
    window.addEventListener('blur', rest);
  }

  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();

  return {
    now,
    target,
    update(dt, camera, object, backdrop, amount) {
      const k = 1 - Math.exp(-dt * (target.x === 0 && target.y === 0 ? 3.2 : 4.6));
      now.x += (target.x - now.x) * k;
      now.y += (target.y - now.y) * k;
      const m = camera.matrixWorld.elements;
      right.set(m[0], 0, m[2]).normalize();
      up.set(0, 1, 0);
      qa.setFromAxisAngle(up, now.x * 0.2 * amount);
      qb.setFromAxisAngle(right, now.y * 0.11 * amount * amount);
      object.quaternion.copy(qb).multiply(qa);
      backdrop.position.x = -now.x * 0.55 * amount;
      backdrop.position.y = now.y * 0.3 * amount;
    },
  };
}
