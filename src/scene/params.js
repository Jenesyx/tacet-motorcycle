// Every animated value in the film lives here. GSAP writes to it, the render loop reads from it.
// Units are metres. The bike faces +X, its right side faces +Z, the ground is y = 0.

export const REST = {
  chassis: [-0.013, 0.528, 0],
  battery: [0.181, 0.417, 0],
  motor: [-0.151, 0.363, 0],
  wheel_rear: [-0.725, 0.313, 0],
  wheel_front: [0.725, 0.296, 0],
  body: [0.007, 0.802, 0],
};

export const RADIUS = { wheel_rear: 0.311, wheel_front: 0.296 };

const part = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ x, y, z, rx, ry, rz });

export const P = {
  cam: { px: 2.35, py: 1.0, pz: 3.55, tx: 0, ty: 0.56, tz: 0, fov: 34, sx: 0.19, sy: 0 },
  // exploded formation shown in the hero
  parts: {
    chassis: part(0, 0.12, 0),
    battery: part(0.72, -0.12, 0.9, 0, 0.2, 0),
    motor: part(0.2, -0.13, 1.0, 0, 0.34, 0),
    wheel_rear: part(-0.42, 0.3, -0.1, 0, 0.32, 0),
    wheel_front: part(0.17, 0.14, -0.12, 0, 0.26, 0),
    body: part(-0.02, 0.56, 0, 0, 0, 0.05),
  },
  lift: 0, // whole bike above the ground
  spin: 0, // extra wheel rotation while parked
  motorSpin: 0,
  lean: 0,
  env: 1,
  key: 1,
  glow: 1,
  word: 1,
  head: 0,
  tail: 0,
  road: 0,
  speed: 0,
  dust: 1,
  tilt: 1,
};

// Load-in only. Kept apart from scroll so both can run without fighting.
export const INTRO = {
  chassis: part(0, -0.5, -5, 0, 0.5, 0),
  battery: part(2.6, -0.2, 4.2, 0.8, 1.8, 0.4),
  motor: part(-3.4, 0.2, 4.4, 1.2, -2.2, 0.6),
  wheel_rear: part(-5.2, 0.6, -1.5, 0.4, 1.4, 5),
  wheel_front: part(5.2, 0.2, 1.8, -0.3, -1.4, -5),
  body: part(0.5, 3.6, -1.6, -0.5, 0.8, 0.3),
  // 1 = held back (dark), 0 = fully released
  glowHold: 1,
  wordHold: 1,
  envHold: 1,
};
