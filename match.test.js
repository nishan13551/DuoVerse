import test from "node:test";
import assert from "node:assert/strict";
import { create, tick } from "./match.js";
const idle = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
];
function live(m) {
  let s = create(m);
  s.hold = 0;
  return s;
}
test("all modes stay finite through simulated play", () => {
  for (let m = 0; m < 13; m++) {
    let s = create(m, 2);
    for (let j = 0; j < 8000; j++) {
      tick(s, []);
      for (const p of [...s.p, s.b, ...s.shots])
        assert(Number.isFinite(p.x + p.y + p.vx + p.vy));
    }
  }
});
test("goal line vs wall, reset once and sudden death", () => {
  for (const m of [0, 2, 3, 5, 6]) {
    let s = live(m);
    s.b.x = 989;
    s.b.y = 60;
    s.b.vx = 520;
    tick(s, idle);
    assert.equal(s.score[0], 0);
    assert(s.b.vx < 0);
    s.b.x = 988;
    s.b.vx = 600;
    s.b.y = m === 2 ? 400 : 280;
    for (let j = 0; j < 15; j++) tick(s, idle);
    assert.deepEqual(s.score, [1, 0]);
    assert.equal(s.winner, m === 5 ? 0 : -1);
  }
});
test("clock and overtime", () => {
  for (let t of [2, 3, 5]) {
    let s = create(0, t);
    assert.equal(s.left, 60 * t);
    s.left = 0.001;
    s.hold = 0;
    tick(s, idle);
    assert(s.extra);
    s.b.x = 5;
    tick(s, idle);
    assert.equal(s.winner, 1);
  }
});
test("shootout alternates five times then resolves a full sudden death pair", () => {
  for (const m of [1, 4]) {
    let s = live(m);
    for (let n = 0; n < 12; n++) {
      s.hold = 0;
      s.flight = true;
      s.b.y = 89;
      s.b.x =
        n === 10
          ? m === 1
            ? 350
            : 500 + 158 * Math.sin((s.t + 1 / 60) * 2.45)
          : 750;
      tick(s, idle);
      assert.equal(s.turn, n + 1);
      if (n < 11) assert.equal(s.winner, -1);
    }
    assert.equal(s.winner, 0);
  }
});
test("stick jump and overhead kick", () => {
  let s = live(2);
  s.b.x = 265;
  s.b.y = 413;
  tick(s, [{ x: 1, y: 0, jump: true, fire: true }, idle[1]]);
  assert(s.p[0].y < 464 && s.b.vx > 500 && s.b.vy < 0);
});
test("team pass transfers control", () => {
  let s = live(6);
  s.owner = 0;
  tick(s, [{ x: 1, y: 0, pass: true }, idle[1]]);
  assert.equal(s.control[0], 4);
  for (let k = 0; k < 40; k++) tick(s, [{ ...idle[0], pass: true }, idle[1]]);
  assert.equal(s.owner, 4);
  assert.equal(s.control[0], 4);
  tick(s, idle);
  tick(s, [{ x: 0, y: -1, pass: true }, idle[1]]);
  assert.equal(s.control[0], 2);
});
test("six distinct battle scoring conditions", () => {
  for (let m = 7; m <= 12; m++) {
    let s = live(m),
      p = s.p[1];
    if (m === 7 || m === 8) {
      p.hp = 1;
      s.shots.push({ ...p, life: 1, i: 0 });
    }
    if (m === 9) s.p[0].x = 500;
    if (m === 10) {
      s.p[0].flag = true;
      s.p[0].x = 50;
    }
    if (m === 11) s.shots.push({ ...p, life: 0.01, i: -1 });
    if (m === 12) p.x = 950;
    tick(s, idle);
    assert(s.score[0] > 0, "mode " + m);
  }
});
