import { classicStep } from "./classic.js";
import { stickStep } from "./stick.js";
const { hypot, abs, sin, min, max } = Math,
  dt = 1 / 60;
const clamp = (n, l, h) => max(l, min(h, n));
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
const unit = (x, y) => {
  let d = hypot(x, y) || 1;
  return [x / d, y / d];
};
const side = (i) => (i % 2 ? -1 : 1);
const point = (x, y) => ({ x, y, vx: 0, vy: 0 });
export function create(m, minutes = 3) {
  let s = {
    m,
    t: 0,
    left: minutes * 60,
    score: [0, 0],
    winner: -1,
    turn: 0,
    events: 0,
    notice: "Kickoff",
    control: [0, 1],
  };
  reset(s);
  return s;
}
function reset(s) {
  s.hold = 0.95;
  s.b = point(500, 280);
  s.shots = [];
  s.owner = -1;
  s.loose = 0;
  s.flight = false;
  s.timer = 0;
  s.control = [0, 1];
  s.p = Array.from({ length: s.m === 6 ? 6 : 2 }, (_, i) => ({
    ...point(
      500 - side(i) * [260, 340, 155][i >> 1],
      s.m === 2 ? 464 : [280, 150, 410][i >> 1],
    ),
    cd: 0,
    dash: 0,
    hp: 3,
    power: 0,
    charge: 0,
    vy: 0,
    face: side(i),
    aim: 0,
    spin: 0,
    flag: false,
    walking: false,
  }));
  if (s.m === 1 || s.m === 4) {
    s.aim = 500;
    s.b = point(500, 390);
    s.p[s.turn % 2].x = 500;
    s.p[s.turn % 2].y = 440;
    Object.assign(s.p[1 - (s.turn % 2)], { x: 500, y: 95 });
    s.target = 500;
  }
  s.star = point(500, 130);
  s.radius = 365;
}
function end(s, i) {
  s.winner = i;
  s.notice = "Winner";
  s.events++;
}
function award(s, i, msg = "Goal!") {
  s.score[i]++;
  s.events++;
  s.notice = msg;
  if (s.m === 5 || s.extra || (s.score[i] >= (s.m === 10 ? 3 : 5) && s.m >= 7))
    return end(s, i);
  reset(s);
}
function attempt(s, good) {
  let i = s.turn % 2;
  if (good) s.score[i]++;
  s.events++;
  s.notice = good ? "Scored!" : "Denied!";
  s.turn++;
  if (s.turn >= 10 && s.turn % 2 === 0 && s.score[0] !== s.score[1])
    return end(s, +(s.score[1] > s.score[0]));
  reset(s);
}
function penalty(s, input) {
  const i = s.turn % 2,
    a = input[i],
    d = input[1 - i],
    g = s.p[1 - i],
    b = s.b;
  s.timer += dt;
  s.target = 500 + 158 * sin(s.t * 2.45);
  if (s.m === 4) {
    g.x = 500 + 163 * sin(s.t * 1.7);
  } else {
    if (d.dash && !g.cd) {
      g.vx = (d.x || Math.sign((d.ax ?? 500) - 500)) * 660;
      g.cd = 1;
    }
    g.x = clamp(g.x + (g.vx + 230 * d.x) * dt, 310, 690);
    g.vx *= 0.93;
    g.cd = max(0, g.cd - dt);
  }
  if (!s.flight) {
    s.aim = clamp(a.ax ?? (s.aim ?? 500) + a.x * 6, 280, 720);
    if (a.fire) s.p[i].charge = min(1, s.p[i].charge + dt);
    if ((!a.fire && s.p[i].charge) || s.timer > 6) {
      s.flight = true;
      b.vy = -440 - 360 * s.p[i].charge;
      b.vx = (s.aim - 500) * (-b.vy / 300);
    }
  } else {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y <= 90) {
      attempt(
        s,
        s.m === 4
          ? abs(b.x - s.target) < 46
          : abs(b.x - 500) < 195 && abs(b.x - g.x) > 43,
      );
      s.aim = 500;
    }
  }
}
function bot(s, i) {
  let p = s.p[s.control[i]],
    q = s.p[s.control[1 - i]],
    goal = 500 + side(i) * 500;
  if (s.m === 2) {
    // Anticipate the landing point. One player presses, the other hangs back.
    const dx = s.b.x - p.x,
      d = abs(dx),
      forward = side(i);
    const target = clamp(
      s.b.x + s.b.vx * 0.095 - forward * (35 + 12 * sin(s.t * 2.5 + i)),
      32,
      968,
    );
    const attack = dx * forward > 0 && d < 71 + 6 * sin(s.t * 2 + i);
    return {
      x: attack
        ? forward
        : abs(target - p.x) < 13
          ? 0
          : Math.sign(target - p.x),
      y: 0,
      jump: d < 125 && s.b.y < 386 + 20 * sin(s.t + i) && s.b.vy > 0,
      fire:
        attack &&
        s.b.y > p.y - 78 &&
        s.b.y < p.y + 45 &&
        (s.t + i * 0.2) % 0.83 < 0.68,
    };
  }
  let t = s.m >= 7 ? q : s.b;
  if (s.m === 9)
    t = point(500 + 140 * sin(s.t * 1.2 + i * 2), 280 + 50 * sin(s.t * 3));
  if (s.m === 10)
    t = point(
      p.flag ? 1000 - goal : goal,
      280 +
        (p.flag ? -1 : 1) * side(i) * min(178, abs(p.x - 500) < 300 ? 178 : 40),
    );
  if (s.m === 11) t = point(500 + 250 * sin(s.t * 2), 300 + 120 * sin(s.t * 3));
  const [x, y] = unit(t.x - p.x, t.y - p.y);
  if (s.m === 1 || s.m === 4)
    return {
      x: sin(s.t * 3),
      ax: 500 + 130 * sin(s.t * 2),
      fire: s.timer < 1.25,
    };
  return {
    x,
    y,
    ax: s.m >= 7 ? q.x : goal,
    ay: s.m >= 7 ? q.y : 280 + 65 * sin(s.t),
    fire: s.m >= 7 ? (s.t + i * 0.4) % 1.8 < 0.92 : s.t % 1 < 0.65,
    dash: s.t % 2 < 0.08,
    jump: s.m === 2 && abs(p.x - t.x) < 100 && t.y < 415,
  };
}
export function tick(s, inputs) {
  if (s.winner !== -1) return;
  if (s.hold > 0) {
    s.hold -= dt;
    return;
  }
  s.t += dt;
  const a = [0, 1].map((i) => inputs[i] ?? bot(s, i));
  if ([1, 4].includes(s.m)) {
    penalty(s, a);
    return;
  }
  if (s.m <= 6 && s.m !== 5 && !s.extra) {
    s.left -= dt;
    if (s.left <= 0) {
      if (s.score[0] !== s.score[1]) return end(s, +(s.score[1] > s.score[0]));
      s.extra = true;
      s.left = 0;
    }
  }
  if (s.m === 2 || s.m === 0) {
    const scorer = s.m === 0 ? classicStep(s, inputs) : stickStep(s, a);
    if (scorer >= 0) award(s, scorer);
    return;
  }
  const battle = s.m >= 7,
    b = s.b;
  s.loose = max(0, s.loose - dt);
  for (const [j, p] of s.p.entries()) {
    let i = j % 2,
      u = a[i];
    if (s.control[i] !== j) {
      const chase =
        dist(p, b) < dist(s.p[s.control[i]], b) && s.owner % 2 !== i;
      const [x, y] = unit(
        (chase ? b.x : clamp(b.x - side(i) * (j < 4 ? 210 : -155), 100, 900)) -
          p.x,
        (chase ? b.y : j < 4 ? 155 : 405) - p.y,
      );
      u = { x, y, fire: s.t % 1 < 0.5 };
    }
    for (let k of ["cd", "dash", "power", "spin"]) p[k] = max(0, p[k] - dt);
    let [x, y] = unit(u.x, u.y);

    const aim = unit(
      (u.ax ?? p.x + (x || (!y ? side(i) : 0))) - p.x,
      (u.ay ?? p.y + y) - p.y,
    );
    p.aim = Math.atan2(aim[1], aim[0]);
    p.walking = !!(x || y);
    if (u.dash && !p.dash) {
      p.dash = 1.3;
      p.vx += 470 * (x || (!y ? side(i) : 0));
      p.vy += 470 * y;
    }
    let speed = (p.power ? 335 : 229) * (j !== s.control[i] ? 0.78 : 1);
    p.x = clamp(p.x + (speed * x + p.vx) * dt, 22, 978);
    p.vx *= 0.9;
    {
      p.y = clamp(p.y + (speed * y + p.vy) * dt, 24, 536);
      p.vy *= 0.9;
    }
    if (battle) {
      if (u.fire && !p.cd && s.m !== 11) {
        p.cd = s.m === 8 ? 0.55 : 0.27;
        s.shots.push({
          ...point(p.x, p.y),
          vx: aim[0] * 640,
          vy: aim[1] * 640,
          life: s.m === 8 ? 2.4 : 1.45,
          i,
        });
      }
      continue;
    }

    if (s.m === 3 && dist(s.star, p) < 40) {
      p.power = 4;
      s.star.y = 560 - s.star.y;
    }
    if (
      !s.loose &&
      dist(p, b) < 42 &&
      (s.owner < 0 ||
        (s.owner % 2 !== i && (p.dash > 1.04 || (u.tackle && !p.cd))))
    ) {
      s.owner = j;
      s.loose = 0.2;
    }
    if (u.fire) p.charge = min(1, p.charge + dt * 1.5);
    if (u.tackle && !p.cd) p.cd = 0.45;
    if (s.owner === j) {
      const mate = s.m === 6 && u.pass ? s.p[(j + 2) % 6] : null;
      let [dx, dy] = mate ? unit(mate.x - p.x, mate.y - p.y) : aim;
      b.x = p.x + dx * 31;
      b.y = p.y + dy * 31;
      b.vx = b.vy = 0;
      if (mate || (!u.fire && p.charge)) {
        let v = mate ? 540 : (535 + p.charge * 465) * (p.power ? 1.45 : 1);
        b.vx = dx * v;
        b.vy = dy * v;
        s.owner = -1;
        s.loose = 0.11;
        if (mate) s.control[i] = (j + 2) % 6;
      }
    }
    if (!u.fire) p.charge = 0;
  }
  if (battle) return arena(s);
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.vx *= 0.993;
  b.vy *= 0.993;
  const floor = 547;
  if (b.y > floor || b.y < 13) {
    b.y = clamp(b.y, 13, floor);
    b.vy *= -0.77;
  }
  if (b.x <= 10 || b.x >= 990) {
    if (abs(b.y - 280) < 99) return award(s, +(b.x < 500));
    b.x = clamp(b.x, 11, 989);
    b.vx *= -0.84;
    s.owner = -1;
    s.loose = 0.08;
  }
}
function arena(s) {
  s.radius = max(135, 365 - (s.t % 30) * 8);
  if (s.m === 11 && Math.floor(s.t * 5) !== Math.floor((s.t - dt) * 5)) {
    let p = s.p[Math.floor(s.t * 5) % 2];
    s.shots.push({ ...point(p.x, p.y), life: 0.84, i: -1 });
  }
  for (const [i, p] of s.p.entries()) {
    let r = dist(p, point(500, 280));
    if (s.m === 12 && r > s.radius) return award(s, 1 - i, "Ring out!");
    if (s.m === 9 && r < 109 && dist(s.p[1 - i], point(500, 280)) >= 109) {
      s.score[i] += dt;
      if (s.score[i] >= 20) {
        s.score[i] = 20;
        return end(s, i);
      }
    }
    if (s.m === 10 && abs(p.y - 280) < 75) {
      if ((i ? 1000 - p.x : p.x) > 915) p.flag = true;
      if (p.flag && (i ? 1000 - p.x : p.x) < 85)
        return award(s, i, "Captured!");
    }
  }
  for (const h of s.shots) {
    h.life -= dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    if (h.i < 0) {
      if (h.life <= 0)
        for (const [i, p] of s.p.entries())
          if (dist(p, h) < 63) return award(s, 1 - i, "Impact!");
      continue;
    }
    if (h.x < 0 || h.x > 1000 || h.y < 0 || h.y > 560) {
      if (s.m !== 8) {
        h.life = 0;
        continue;
      }
      if (h.x < 0 || h.x > 1000) h.vx *= -1;
      if (h.y < 0 || h.y > 560) h.vy *= -1;
    }
    let p = s.p[1 - h.i];
    if (dist(p, h) < 28) {
      h.life = 0;
      p.vx = h.vx * (s.m === 12 ? 1.45 : 0.35);
      p.vy = h.vy * (s.m === 12 ? 1.45 : 0.35);
      if (s.m === 12) continue;
      if (--p.hp <= 0 || s.m === 8) {
        if ([9, 10].includes(s.m))
          Object.assign(p, point(h.i ? 920 : 80, 280), { flag: false, hp: 3 });
        else return award(s, h.i, "Tagged!");
      }
    }
  }
  s.shots = s.shots.filter((h) => h.life > 0);
}
