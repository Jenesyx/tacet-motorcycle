import { gsap } from 'gsap';
import { P, INTRO } from './scene/params.js';

// The film. One unit of timeline time equals one viewport height of scroll.
export const CHAPTERS = [
  { id: 'battery', from: 1.08, to: 2.5, at: 2.15 },
  { id: 'motor', from: 2.72, to: 4.05, at: 3.86 },
  { id: 'wheels', from: 4.3, to: 5.65, at: 5.35 },
  { id: 'body', from: 5.9, to: 7.42, at: 7.2 },
  { id: 'lights', from: 7.8, to: 8.95, at: 8.6 },
  { id: 'road', from: 9.55, to: 10.55, at: 10.15 },
];

const cam = (px, py, pz, tx, ty, tz, fov, sx = 0, sy = 0) => ({ px, py, pz, tx, ty, tz, fov, sx, sy });

export function buildFilm(duration) {
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } });
  const c = P.cam;
  const { chassis, battery, motor, wheel_rear: rear, wheel_front: front, body } = P.parts;

  // hero opens up: everything but the frame drifts out of shot
  tl.to(c, { ...cam(1.35, 0.66, 3.0, 0.06, 0.38, 0, 27, 0.12), duration: 1.25 }, 0.1)
    .to(P, { word: 0, duration: 0.55 }, 0.15)
    .to(P, { tilt: 0.45, duration: 1 }, 0.1)
    .to(chassis, { y: 0, duration: 1 }, 0.1)
    .to(body, { y: 2.6, z: -0.6, rz: 0.12, duration: 1.05, ease: 'sine.in' }, 0.1)
    .to(rear, { x: -4.4, y: 0.1, z: 0, ry: 0, duration: 1.1, ease: 'sine.in' }, 0.1)
    .to(front, { x: 4.6, y: 0.1, z: 0, ry: 0, duration: 1.1, ease: 'sine.in' }, 0.1)
    .to(motor, { x: -2.4, y: 0.3, z: 2.8, ry: -1.2, duration: 1.1, ease: 'sine.in' }, 0.1)
    .to(battery, { x: 0.32, y: 0.05, z: 1.15, ry: 0.42, duration: 1.1 }, 0.1);

  // battery: lines up, then slides home
  tl.to(battery, { x: 0, y: 0, ry: 0, duration: 0.5 }, 1.3)
    .to(battery, { z: 0, duration: 0.75, ease: 'power2.in' }, 1.45)
    .to(c, { ...cam(0.62, 0.56, 3.12, 0.02, 0.38, 0, 26, 0.12), duration: 1.2 }, 1.4)
    .to(P, { lift: 0.018, duration: 0.05, ease: 'none', yoyo: true, repeat: 1 }, 2.2);

  // motor: screws in from the camera side
  tl.to(c, { ...cam(-1.5, 0.6, 2.7, -0.08, 0.36, 0, 26, -0.17), duration: 1.0 }, 2.5)
    .fromTo(motor, { x: -1.1, y: 0.18, z: 1.9, ry: 0.9, rx: 0.2 }, { x: 0, y: 0, z: 0.55, ry: 0, rx: 0, duration: 0.8, ease: 'power1.out', immediateRender: false }, 2.7)
    .to(P, { motorSpin: Math.PI * 3, duration: 1.2, ease: 'power1.inOut' }, 2.7)
    .to(motor, { z: 0, duration: 0.45, ease: 'power2.in' }, 3.45)
    .to(c, { ...cam(-1.15, 0.52, 2.35, -0.1, 0.34, 0, 26, -0.2), duration: 0.8, ease: 'sine.out' }, 3.35);

  // wheels: frame rises on nothing, wheels roll under it, weight settles
  tl.to(c, { ...cam(0.55, 0.42, 4.6, 0, 0.5, 0, 28, 0.14, 0.03), duration: 1.0 }, 4.05)
    .to(P, { lift: 0.34, duration: 0.8 }, 4.0)
    .set([rear, front], { y: -0.34, z: 0, ry: 0 }, 4.0)
    .to([rear, front], { y: () => -0.34, duration: 0.01 }, 4.05)
    .to(rear, { x: 0, duration: 1.05, ease: 'power2.out' }, 4.25)
    .to(front, { x: 0, duration: 1.05, ease: 'power2.out' }, 4.25)
    .to([rear, front], { y: 0, duration: 0.4, ease: 'power2.in' }, 5.12)
    .to(P, { lift: 0, duration: 0.4, ease: 'power2.in' }, 5.12)
    .to(P, { lift: -0.012, duration: 0.07, yoyo: true, repeat: 1, ease: 'none' }, 5.53);

  // body: lowers from above
  tl.to(c, { ...cam(2.45, 1.5, 3.1, 0.02, 0.55, 0, 29, 0.15), duration: 1.1 }, 5.62)
    .set(body, { x: 0, y: 2.3, z: 0, rz: 0.1, ry: -0.18 }, 5.6)
    .to(body, { y: 0.16, rz: 0, ry: 0, duration: 0.95, ease: 'power2.out' }, 5.95)
    .to(body, { y: 0, duration: 0.28, ease: 'power2.in' }, 6.9)
    .to(c, { ...cam(2.6, 1.1, 2.95, 0.02, 0.52, 0, 28, 0.15), duration: 0.7, ease: 'sine.out' }, 6.75);

  // lights: studio goes dark, lamps flicker, hold
  tl.to(c, { ...cam(3.3, 0.74, 1.75, 0.16, 0.52, 0, 27, -0.15), duration: 0.95 }, 7.25)
    .to(P, { env: 0.07, key: 0.03, glow: 0, dust: 0.4, duration: 0.6 }, 7.35)
    .to(P, { tail: 1, duration: 0.05 }, 8.02)
    .to(P, { head: 0.55, duration: 0.03, ease: 'none' }, 8.08)
    .to(P, { head: 0.05, duration: 0.03, ease: 'none' }, 8.13)
    .to(P, { head: 0.8, duration: 0.03, ease: 'none' }, 8.18)
    .to(P, { head: 0.3, duration: 0.03, ease: 'none' }, 8.23)
    .to(P, { head: 1, duration: 0.2, ease: 'power2.out' }, 8.27)
    .to(P, { env: 0.42, dust: 1, duration: 0.4 }, 8.3);

  // road: floor becomes asphalt in the dark, camera swings behind, dusk rises
  tl.to(P, { env: 0.05, duration: 0.22 }, 8.86)
    .set(P, { road: 0.49 }, 9.07)
    .set(P, { road: 1 }, 9.08)
    .to(P, { env: 0.95, duration: 0.75 }, 9.1)
    .to(P, { key: 0, duration: 0.2 }, 8.9)
    .to(P, { speed: 30, duration: 1.25, ease: 'power1.in' }, 9.1)
    .to(P, { tilt: 0.22, duration: 0.4 }, 9)
    .to(c, { ...cam(0.5, 0.95, 4.5, 0.1, 0.62, 0, 30, 0), duration: 0.62, ease: 'sine.in' }, 8.9)
    .to(c, { ...cam(-3.45, 1.12, 1.75, 1.15, 0.62, -0.35, 33, 0.09), duration: 0.72, ease: 'sine.out' }, 9.52);

  // finish: slow tracking shot, more light on the paint
  tl.to(c, { ...cam(1.9, 0.78, 4.35, 0.05, 0.5, 0, 28, 0, -0.01), duration: 1.0 }, 10.6)
    .to(P, { env: 1.9, speed: 24, key: 0.42, duration: 0.8 }, 10.7)
    .to(c, { ...cam(1.1, 0.7, 4.3, 0.02, 0.5, 0, 28, 0, -0.01), duration: Math.max(duration - 11.6, 0.2), ease: 'none' }, 11.6);

  tl.set({}, {}, duration);
  return tl;
}

// Second set-up used behind the reservation form: the bike rides straight at you.
export const RESERVE_SHOT = {
  cam: cam(4.9, 0.66, -0.95, 0.4, 0.62, 0.1, 27, -0.015),
  word: 0,
  glow: 0,
  env: 0.75,
  key: 0,
  speed: 26,
  head: 1,
  tail: 1,
  road: 1,
  tilt: 0.25,
  dust: 1,
};

export function playIntro() {
  const tl = gsap.timeline();
  const zero = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  tl.to(INTRO, { envHold: 0, duration: 1.8, ease: 'power2.out' }, 0)
    .to(INTRO, { glowHold: 0, duration: 2.4, ease: 'power2.out' }, 0.1)
    .to(INTRO, { wordHold: 0, duration: 1.8, ease: 'power2.out' }, 0.5)
    .to(INTRO.chassis, { ...zero, duration: 1.9, ease: 'expo.out' }, 0)
    .to(INTRO.battery, { ...zero, duration: 2.1, ease: 'expo.out' }, 0.16)
    .to(INTRO.motor, { ...zero, duration: 2.1, ease: 'expo.out' }, 0.26)
    .to(INTRO.wheel_rear, { ...zero, duration: 2.2, ease: 'expo.out' }, 0.3)
    .to(INTRO.wheel_front, { ...zero, duration: 2.2, ease: 'expo.out' }, 0.36)
    .to(INTRO.body, { ...zero, duration: 2.3, ease: 'expo.out' }, 0.46);
  return tl;
}

