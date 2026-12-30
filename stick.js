import { integrate } from "./ball.js";
// Coordinates match the side-view renderer. The hip rests 48 units above turf.
const { abs, min, max, hypot, sign } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const dt = 1 / 60,
  radius = 20,
  floor = 512,
  bar = 345;
function move(p, u) {
  const dir = clamp(u.x || 0, -1, 1),
    grounded = p.y >= 464;
  if (abs(dir) > 0.1) p.face = sign(dir);
  const speed = dir * 305;
  const accel = (grounded ? (dir ? 2100 : 2550) : 1320) * dt;
  p.vx += clamp(speed - p.vx, -accel, accel);
  p.x = clamp(p.x + p.vx * dt, 26, 974);
  if (p.x === 26 || p.x === 974) p.vx = 0;
  p.stride = (p.stride || 0) + (p.vx * dt) / 17;
  p.buffer = u.jump && !p.held ? 0.115 : max(0, (p.buffer || 0) - dt);
  p.held = !!u.jump;
  p.land = max(0, (p.land || 0) - dt);
  if (grounded && p.buffer) {
    p.buffer = 0;
    p.vy = -665;
  }
  p.vy += dt * 1450;
  p.y += p.vy * dt;
  if (p.y >= 464) {
    if (p.vy > 260) p.land = 0.14;
    p.y = 464;
    p.vy = 0;
  }
  p.cd = max(0, p.cd - dt);
  p.spin = max(0, p.spin - dt);
  if (u.fire && !p.cd) {
    p.air = p.y < 464;
    p.spin = p.air ? 0.44 : 0.28;
    p.cd = p.spin + 0.08;
    p.kicked = false;
    p.foot = p.face;
  }
}
// Resolve normal velocity relative to the moving contact point.
function collide(b, x, y, r, vx, vy, restitution) {
  let dx = b.x - x,
    dy = b.y - y,
    d = hypot(dx, dy);
  if (d >= r + radius) return;
  let nx = d ? dx / d : 0,
    ny = d ? dy / d : -1;
  b.x = x + nx * (r + radius);
  b.y = y + ny * (r + radius);
  const speed = (b.vx - vx) * nx + (b.vy - vy) * ny;
  if (speed < 0) {
    b.vx -= (1 + restitution) * speed * nx;
    b.vy -= (1 + restitution) * speed * ny;
  }
}
export function stickStep(s, inputs) {
  const b = s.b;
  s.p.forEach((p, i) => move(p, inputs[i]));
  let [a, c] = s.p;
  if (abs(a.y - c.y) < 80 && abs(a.x - c.x) < 44) {
    let mid = clamp((a.x + c.x) / 2, 48, 952),
      dir = sign(c.x - a.x) || 1;
    a.x = mid - dir * 22;
    c.x = mid + dir * 22;
  }
  // Pop out a ball pinched between two converging bodies.
  if (
    !b.safe &&
    abs(a.x - c.x) < 80 &&
    (b.x - a.x) * (b.x - c.x) < 0 &&
    abs(b.y - a.y) < 66 &&
    abs(b.y - c.y) < 66
  ) {
    b.vy = -660;
    b.vx = (a.vx + c.vx) * 0.48;
    b.safe = 0.19;
  }
  // Resolve simultaneous strikes together, independent of seat order.
  let strikes = s.p.filter((p) => {
    const dx = (b.x - p.x) * p.foot,
      dy = b.y - p.y;
    return (
      p.spin > 0.075 &&
      !p.kicked &&
      dx >= -18 &&
      hypot(dx, dy) < 96 &&
      dy > (p.air ? -88 : -34)
    );
  });
  if (strikes.length) {
    const p = strikes[0];
    for (let q of strikes) q.kicked = true;
    b.vx = strikes.length > 1 ? 0 : p.foot * (p.air ? 795 : 670) + p.vx * 0.32;
    b.vy =
      strikes.length > 1
        ? -775
        : p.air
          ? -275
          : p.x < 500 === p.foot > 0
            ? -510
            : -328;
    b.safe = strikes.length > 1 ? 0.2 : 0.09;
    b.kickSpin = strikes.length === 1 ? p.foot * (p.air ? 0.26 : -0.09) : 0;
    b.hit = s.t;
  }
  for (let n = 0; n < 4; n++) {
    const step = dt / 4;
    b.safe = max(0, (b.safe || 0) - step);
    integrate(b, step, 1120, 0.002);
    if (b.kickSpin) {
      b.vy += b.kickSpin * b.vx * step;
      b.kickSpin *= 0.993;
    }
    b.angle = ((b.angle || 0) + (b.vx * step) / radius) % (2 * Math.PI);
    if (!b.safe)
      for (const p of s.p) {
        collide(b, p.x, p.y - 61, 28, p.vx, p.vy, 0.82);
        collide(b, p.x, p.y - 15, 16, p.vx, p.vy, 0.54);
        collide(b, p.x, p.y + 24, 14, p.vx, p.vy, 0.42);
      }
    for (let x of [0, 1000]) collide(b, x, bar, 6, 0, 0, 0.85);
    if (b.y > floor - radius) {
      b.kickSpin = 0;
      b.y = floor - radius;
      b.vy = abs(b.vy) < 75 ? 0 : -abs(b.vy) * 0.68;
      b.vx = sign(b.vx) * max(0, abs(b.vx) - (b.vy ? 9 : step * 170));
    }
    if (b.y < radius) {
      b.y = radius;
      b.vy = abs(b.vy) * 0.7;
    }
    if (b.y <= bar && (b.x <= radius || b.x >= 1000 - radius)) {
      b.x = clamp(b.x, radius, 1000 - radius);
      b.vx = (b.x < 500 ? 1 : -1) * abs(b.vx) * 0.8;
    }
    if (b.y > bar + radius + 5 && (b.x <= 0 || b.x >= 1000))
      return +(b.x < 500);
    b.vx = clamp(b.vx, -1100, 1100);
    b.vy = clamp(b.vy, -900, 900);
  }
  return -1;
}
