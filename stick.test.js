import test from "node:test";
import assert from "node:assert/strict";
import { create, tick } from "./match.js";
const idle = { x: 0, y: 0 };
function round() {
  const s = create(2);
  s.hold = 0;
  return s;
}
function advance(s, frames, u = idle, v = idle) {
  for (let n = 0; n < frames; n++) tick(s, [u, v]);
}
test("ground movement accelerates, brakes, and can't walk through the rival", () => {
  const s = round(),
    right = { x: 1, y: 0 };
  advance(s, 1, right);
  assert(s.p[0].vx > 0 && s.p[0].vx < 100);
  advance(s, 10, right);
  assert.equal(s.p[0].vx, 305);
  advance(s, 9);
  assert.equal(s.p[0].vx, 0);
  advance(s, 46, right, { x: -1, y: 0 });
  assert(s.p[1].x - s.p[0].x >= 44);
});
test("one jump per press, with a second jump queued before landing", () => {
  const s = round(),
    jump = { ...idle, jump: true };
  advance(s, 70, jump);
  assert.equal(s.p[0].y, 464);
  advance(s, 1);
  advance(s, 1, jump);
  advance(s, 51);
  advance(s, 6, jump);
  assert(s.p[0].vy < 0);
});
test("a loose ball slows to rest on the turf", () => {
  const s = round();
  s.b.vx = 90;
  advance(s, 360);
  assert.equal(s.b.y, 492);
  assert(Math.abs(s.b.vx) < 0.01 && Math.abs(s.b.vy) < 0.01);
});
test("both crossbars reflect a fast ball without a phantom point", () => {
  for (let direction of [1, -1]) {
    let s = round();
    Object.assign(s.b, {
      x: direction > 0 ? 968 : 32,
      y: 349,
      vx: direction * 1050,
    });
    advance(s, 1);
    assert(s.b.vx * direction < 0);
    assert.deepEqual(s.score, [0, 0]);
  }
});
test("a falling ball rebounds off the head and a stationary kick launches it", () => {
  let s = round();
  Object.assign(s.b, { x: 240, y: 351, vy: 515 });
  advance(s, 1);
  assert(s.b.vy < 0);
  s = round();
  Object.assign(s.b, { x: 293, y: 492 });
  advance(s, 1, { ...idle, fire: true });
  assert(s.b.vx > 650 && s.b.vy < 0);
});
test("simultaneous strikes pop the ball up without a seat advantage", () => {
  const s = round();
  s.p[0].x = 455;
  s.p[1].x = 545;
  s.b.y = 492;
  const kick = { ...idle, fire: true };
  advance(s, 1, kick, kick);
  assert.equal(s.b.vx, 0);
  assert(s.b.vy < -700);
});
test("two bots can break a midfield stalemate", () => {
  const s = round();
  for (let n = 0; n < 3600; n++) tick(s, []);
  assert(s.score[0] > 0 && s.score[1] > 0);
});
