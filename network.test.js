import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import WebSocket from "ws";
const port = 18917;
function client() {
  const w = new WebSocket("ws://127.0.0.1:" + port, {
    origin: "http://127.0.0.1:" + port,
  });
  w.on("message", (data) => {
    const a = JSON.parse(data);
    if (a.token) w.id = a;
    else w.state = a;
  });
  w.cmd = (cmd, data = {}) => w.send(JSON.stringify({ cmd, ...data }));
  return w;
}
async function until(fn) {
  const limit = Date.now() + 9500;
  while (!fn()) {
    if (Date.now() > limit) throw Error("Timeout " + fn.toString());
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
test("two peers, held input, freeze and resume, same result, rematch, mode switch", async (t) => {
  const server = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: port },
  });
  const peers = [];
  t.after(() => {
    for (let w of peers) w.terminate();
    server.kill();
  });
  await once(server.stdout, "data");
  const a = client();
  peers.push(a);
  await once(a, "open");
  a.cmd("host");
  await until(() => a.id);
  let b = client();
  peers.push(b);
  await once(b, "open");
  b.cmd("join", { key: a.id.key });
  await until(() => b.state?.ready);
  a.cmd("pick", { mode: 5, min: 3 });
  a.cmd("start");
  a.cmd("input", { x: 1, ax: 1000, ay: 280 });
  await until(() => b.state.game?.p[0].x > 345);
  let id = b.id;
  b.close();
  await until(() => !a.state.ready);
  let frozen = a.state.game.t;
  await new Promise((resolve) => setTimeout(resolve, 140));
  assert.equal(a.state.game.t, frozen);
  b = client();
  peers.push(b);
  await once(b, "open");
  b.cmd("join", id);
  await until(() => b.state?.game?.winner === 0);
  await until(() => a.state.game.winner === 0);
  assert.deepEqual(a.state.game.score, b.state.game.score);
  a.cmd("start");
  await until(() => b.state.game.winner === -1);
  assert.deepEqual(b.state.game.score, [0, 0]);
  a.cmd("menu");
  a.cmd("pick", { mode: 7, min: 3 });
  a.cmd("start");
  await until(() => b.state.game?.m === 7);
  a.cmd("menu");
  a.cmd("pick", { mode: 2, min: 2 });
  a.cmd("start");
  await until(() => b.state.game?.m === 2 && b.state.game.hold <= 0);
  b.cmd("input", { x: -1, fire: true, jump: true });
  await until(() => a.state.game.p[1].y < 430 && a.state.game.p[1].spin > 0);
  await until(() => b.state.game.p[1].y < 430 && b.state.game.p[1].spin > 0);
  assert.equal(a.state.game.m, 2);
  assert.equal(b.state.game.m, 2);
});
