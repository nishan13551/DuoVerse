import test from "node:test";
import assert from "node:assert/strict";
import { create, tick } from "./match.js";
import { writer, reader } from "./input.js";
const idle = { x: 0, y: 0 };
test("Classic analog stride accelerates and brakes", () => {
  const s = create(0);
  s.hold = 0;
  for (let i = 0; i < 30; i++) tick(s, [{ x: 0.5, y: 0 }, idle]);
  assert(s.p[0].stride > 2 && s.p[0].vx > 126 && s.p[0].vx < 132);
  for (let i = 0; i < 18; i++) tick(s, [idle, idle]);
  assert(s.p[0].vx < 1);
});
test("Classic held shot travels toward aim on release and slows", () => {
  const s = create(0);
  s.hold = 0;
  s.owner = 0;
  for (let i = 0; i < 40; i++) tick(s, [{ ...idle, fire: true }, idle]);
  tick(s, [{ ...idle, ax: 1000, ay: 240 }, idle]);
  assert.equal(s.owner, -1);
  assert(s.b.vx > 950 && s.b.vy < 0);
  const v = s.b.vx;
  tick(s, [idle, idle]);
  assert(s.b.vx < v);
});
test("slide wins possession and temporarily stuns opponent", () => {
  const s = create(0);
  s.hold = 0;
  s.owner = 0;
  s.p[1].x = 320;
  s.b.x = 273;
  tick(s, [idle, { x: -1, y: 0, tackle: true }]);
  assert.equal(s.owner, 1);
  assert(s.p[0].stun > 0);
});
test("binary controls preserve aim, held buttons and release", () => {
  const encode = writer(),
    decode = reader();
  for (const a of [
    { x: 0.5, y: -1, fire: true, ax: 0, ay: 300 },
    { x: 0.5, y: -1, fire: true, ax: 0, ay: 322 },
    idle,
  ]) {
    const u = decode(encode(a));
    assert.equal(u.x, a.x);
    assert.equal(u.ay, a.ay);
    assert.equal(u.fire, !!a.fire);
  }
});
