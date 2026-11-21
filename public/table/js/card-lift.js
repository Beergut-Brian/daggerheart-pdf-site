// The attack card "picks up" when you hover it: it rises toward the viewer, tilts up and grows so its rows are easy to read and
// click, and sets back down when an attack is chosen or the pointer leaves. Pure state here (no three.js), the pose is applied
// to the note mesh by applyLift. Unit-tested in tests/unit/card-lift.test.ts.

export const LIFT_UP_MS = 220, LIFT_DOWN_MS = 280;   // short eases; down is a touch slower so it settles

// The lift's pose, relative to the card lying down: x, y, z move it (toward the viewer and up), tilt turns its far edge up
// (radians, about the world x axis), yaw turns it toward the camera, grow scales it.
export const LIFT_POSE = { x: 0.9, y: 0.95, z: 0.7, tilt: 0.78, yaw: -0.2, grow: 1.4 };

const smoothstep = (u) => u * u * (3 - 2 * u);

// state: { k: 0..1 how far up, want: bool, armed: bool }. Hover only raises the card while armed; after a choice (or a leave
// that left the card under a still pointer) it stays down until the pointer has been seen off the card once.
export function createLiftState({ calm = false } = {}) {
  const s = { k: 0, want: false, armed: true };
  return {
    s,
    // the pointer is over the card (true) or not (false)
    hover(over) {
      if (!over) { s.armed = true; s.want = false; return; }
      if (s.armed) s.want = true;
    },
    pick() { if (s.armed) s.want = true; },            // a tap, or keyboard focus on a row
    drop() { s.want = false; s.armed = false; },        // an attack was chosen
    release() { s.want = false; },                     // pointer left / tap outside: down, and it may rise again at once
    // advance by dt seconds; returns the eased amount (0..1) for the pose
    step(dt) {
      const goal = s.want ? 1 : 0;
      if (calm) s.k = goal;
      else if (s.k < goal) s.k = Math.min(goal, s.k + dt * 1000 / LIFT_UP_MS);
      else if (s.k > goal) s.k = Math.max(goal, s.k - dt * 1000 / LIFT_DOWN_MS);
      return smoothstep(s.k);
    },
    get up() { return s.want; },
    get eased() { return smoothstep(s.k); },
  };
}

// put the note mesh at its resting pose blended toward the lifted one by e (0..1)
export function applyLift(mesh, rest, e, pose = LIFT_POSE) {
  mesh.position.set(rest.x + pose.x * e, rest.y + pose.y * e, rest.z + pose.z * e);
  mesh.rotation.set(rest.rx + pose.tilt * e, rest.ry + pose.yaw * e, 0);
  mesh.scale.setScalar(1 + (pose.grow - 1) * e);
  mesh.updateMatrixWorld(true);
}
