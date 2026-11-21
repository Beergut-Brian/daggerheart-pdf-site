// The shape of a die's throw, as plain numbers (no three.js): used by dice3d.js, unit-tested in tests/unit/dice-flight.test.ts.
//
// Why this file exists: the throw used to read as the die hitting a ceiling. It rose to the top, hung there while a
// lateral 11 Hz shake buzzed it (dice3d.js lift()), and the throw then began at its top with the sideways speed already
// at its maximum (easeOut3 has 3x the mean speed at t = 0) while the height was at its apex. Sideways speed jumped from 0
// to 3x in one frame at the highest point. Here the sideways speed ramps up from rest, so there is no jump at the top,
// the rise is one continuous arc into the fall, and the sideways speed then fades with the bounces.

const smooth = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

// vertical offset above resting during the throw: a fall from the apex h0, then bounces of falling height
export const BOUNCES = [[0, 0.36, -1], [0.36, 0.58, 0.32], [0.58, 0.72, 0.11], [0.72, 0.8, 0.035]];
export function hop(t, h0) {
  for (const [a, b, h] of BOUNCES) {
    if (t < a || t >= b) continue;
    const u = (t - a) / (b - a);
    return h < 0 ? h0 * (1 - u * u) : 4 * h * u * (1 - u);
  }
  return 0;
}

// the rise to the throwing hand: height goes up on a quarter sine so its speed is zero at the top, where the fall begins
export const riseCurve = (t) => Math.sin(Math.PI / 2 * Math.min(1, Math.max(0, t)));

// sideways speed through the throw (1 = flight speed): eases in from rest, carries through the fall, then rolls off
const speed = (t) => smooth(0, 0.16, t) * Math.exp(-3.2 * Math.max(0, t - 0.34)) * (1 - smooth(0.62, 1, t));
const N = 200, CUM = [0];
for (let i = 1; i <= N; i++) CUM.push(CUM[i - 1] + (speed((i - 0.5) / N)));
for (let i = 0; i <= N; i++) CUM[i] /= CUM[N];
// share of the way from the hand to the landing spot (0..1) at throw time t (0..1)
export function along(t) {
  if (t <= 0) return 0; if (t >= 1) return 1;
  const f = t * N, i = Math.floor(f);
  return CUM[i] + (CUM[i + 1] - CUM[i]) * (f - i);
}

// how far through its turn the tumble is (0 at the throw's first pose, 1 at the resting pose): eases in and out
export const tumble = (t) => smooth(0, 1, Math.min(1, t / 0.8));
