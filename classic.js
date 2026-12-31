import { integrate } from "./ball.js";
const { hypot, cos, sin, min, max, abs, atan2 } = Math;
const clamp = (v, l, h) => max(l, min(h, v));
const distance = (p, b) => hypot(p.x - b.x, p.y - b.y);
const dt = 1 / 60;
function cpu(s, i) {
  const p = s.p[i],
    b = s.b,
    dir = i % 2 ? -1 : 1,
    has = s.owner === i;
  const tx = has ? (i % 2 ? 0 : 1000) : b.x + b.vx * 0.1 - dir * 9;
  const ty = has ? 280 + sin(s.t * 2) * 38 : b.y + b.vy * 0.1;
  return {
    x: tx - p.x,
    y: ty - p.y,
    ax: i % 2 ? 0 : 1000,
    ay: 280 + 38 * sin(s.t * 3),
    fire: has && p.charge < 0.53,
    tackle: !has && s.owner >= 0 && distance(p, b) < 78,
    dash: !has && distance(p, b) > 320,
  };
}
function support(s, index) {
  const team = index % 2,
    p = s.p[index],
    dir = team ? -1 : 1;
  const slot =
    s.p.findIndex((_, j) => j % 2 === team && j !== s.control[team]) === index;
  const targetX = clamp(s.b.x + dir * (slot ? -195 : 175), 90, 910);
  const targetY = (slot ? 140 : 410) + dir * 46 + (s.b.y - 280) * 0.22;
  return { x: (targetX - p.x) / 75, y: (targetY - p.y) / 75 };
}
function passTo(s, index, u) {
  const p = s.p[index],
    mates = s.p
      .map((q, j) => ({ q, j }))
      .filter(({ j }) => j !== index && j % 2 === index % 2);
  const score = ({ q }) =>
    ((q.x - p.x) * u.x + (q.y - p.y) * u.y) / max(1, distance(q, p));
  if (hypot(u.x, u.y) > 0.15) mates.sort((a, b) => score(b) - score(a));
  else mates.sort((a, b) => distance(a.q, p) - distance(b.q, p));
  const { q, j } = mates[0],
    angle = atan2(q.y - p.y, q.x - p.x);
  Object.assign(s.b, {
    x: p.x + cos(angle) * 31,
    y: p.y + sin(angle) * 31,
    vx: cos(angle) * 565,
    vy: sin(angle) * 565,
    curve: 0,
  });
  p.swing = 0.26;
  p.charge = 0;
  s.control[index % 2] = j;
  s.owner = -1;
  s.loose = 0.055;
}
export function classicStep(s, inputs) {
  const b = s.b;
  s.loose = max(0, s.loose - dt);
  const presses = inputs.map((u, i) => !!u?.pass && !s.passHeld[i]);
  s.passHeld = [!!inputs[0]?.pass, !!inputs[1]?.pass];
  s.p.forEach((p, i) => {
    const u =
        s.control[i % 2] === i ? (inputs[i % 2] ?? cpu(s, i)) : support(s, i),
      dir = i % 2 ? -1 : 1;
    for (const k of ["dash", "cd", "slide", "stun", "swing"])
      p[k] = max(0, (p[k] || 0) - dt);
    const len = max(1, hypot(u.x, u.y)),
      dx = u.x / len,
      dy = u.y / len;
    const has = s.owner === i;
    const moving = hypot(dx, dy) > 0.08;
    p.heading = moving ? atan2(dy, dx) : (p.heading ?? (i % 2 ? Math.PI : 0));
    p.aim =
      u.ax != null
        ? atan2(u.ay - p.y, u.ax - p.x)
        : u.fire || p.charge
          ? atan2(280 - p.y, dir * (i % 2 ? p.x : 1000 - p.x))
          : p.heading;
    if (u.dash && !p.dash && !p.stun) p.dash = 1.6;
    if (!has && u.tackle && !p.cd && !p.stun) {
      p.cd = 0.88;
      p.slide = 0.23;
      const angle = moving ? p.heading : atan2(b.y - p.y, b.x - p.x);
      p.vx = cos(angle) * 495;
      p.vy = sin(angle) * 495;
    }
    const speed = p.stun ? 0 : p.dash > 1.4 ? 470 : has ? 224 : 261;
    const traction = p.slide ? 0.034 : moving ? 0.26 : 0.33;
    p.vx += (dx * speed - p.vx) * traction;
    p.vy += (dy * speed - p.vy) * traction;
    p.x = clamp(p.x + p.vx * dt, 16, 984);
    p.y = clamp(p.y + p.vy * dt, 15, 545);
    p.stride = (p.stride || 0) + (hypot(p.vx, p.vy) * dt) / 22;
    p.walking = hypot(p.vx, p.vy) > 20;
    p.held = !!u.fire;
  });
  for (const [j, a] of s.p.entries())
    for (const c of s.p.slice(j + 1)) {
      const d = distance(a, c) || 0.01;
      if (d < 48) {
        const push = (48 - d) / 2 / d,
          x = (a.x - c.x) * push,
          y = (a.y - c.y) * push;
        a.x = clamp(a.x + x, 16, 984);
        a.y = clamp(a.y + y, 15, 545);
        c.x = clamp(c.x - x, 16, 984);
        c.y = clamp(c.y - y, 15, 545);
      }
    }
  if (!s.loose) {
    const candidates = s.p
      .map((p, i) => ({ p, i, d: distance(p, b) }))
      .filter(
        ({ p, i, d }) =>
          !p.stun &&
          i % 2 !== s.owner % 2 &&
          (s.owner < 0 ? d < 39 : p.slide && d < 58),
      )
      .sort((a, b) => a.d - b.d);
    const first = candidates[0];
    if (first) {
      if (s.owner >= 0) {
        s.p[s.owner].stun = 0.24;
        s.p[s.owner].charge = 0;
      }
      if (s.owner < 0 && hypot(b.vx, b.vy) > 580 && !first.p.slide) {
        b.vx *= -0.57;
        b.vy *= -0.57;
        s.loose = 0.14;
      } else {
        s.owner = first.i;
        s.control[first.i % 2] = first.i;
        b.curve = 0;
        s.loose = 0.15;
        first.p.slide = 0;
      }
    }
  }
  if (s.owner >= 0) {
    const p = s.p[s.owner],
      r = 33 + 3 * sin(p.stride * 2);
    const angle = p.held || p.charge ? p.aim : p.heading;
    b.x = clamp(p.x + r * cos(angle), 12, 988);
    b.y = clamp(p.y + r * sin(angle), 12, 548);
    b.vx = b.vy = 0;
    if (s.m === 6 && presses[s.owner % 2])
      passTo(s, s.owner, inputs[s.owner % 2]);
    else if (p.held) p.charge = min(1, p.charge + dt * 1.7);
    else if (p.charge) {
      const v = 510 + 505 * p.charge;
      b.vx = cos(angle) * v + p.vx * 0.17;
      b.vy = sin(angle) * v + p.vy * 0.17;
      b.curve = clamp(
        (p.vy * cos(angle) - p.vx * sin(angle)) * 0.00065,
        -0.18,
        0.18,
      );
      b.shot = s.t;
      p.swing = 0.26;
      p.charge = 0;
      s.owner = -1;
      s.loose = 0.105;
    } else if ((b.x === 988 || b.x === 12) && abs(b.y - 280) < 49)
      return +(b.x < 500);
  }
  if (s.owner < 0)
    for (let step = 0; step < 4; step++) {
      integrate(b, dt / 4, 0, 0.008, b.curve || 0);
      b.curve = (b.curve || 0) * 0.994;
      const v = hypot(b.vx, b.vy),
        brake = max(0, 1 - (100 * dt) / 4 / (v || 1));
      b.vx *= brake;
      b.vy *= brake;
      if (b.y < 12 || b.y > 548) {
        b.y = clamp(b.y, 12, 548);
        b.vy *= -0.74;
      }
      if (b.x <= 12 || b.x >= 988) {
        if (abs(b.y - 280) < 49) return +(b.x < 500);
        b.x = clamp(b.x, 13, 987);
        b.vx *= -0.78;
        if (abs(abs(b.y - 280) - 55) < 9) b.vy += Math.sign(280 - b.y) * 130;
      }
    }
  return -1;
}
