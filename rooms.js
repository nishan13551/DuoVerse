import { reader } from "./input.js";
import { create, tick } from "./match.js";
import { modes } from "./public/modes.js";
export function serveRooms({ rooms, lan, randomUUID }) {
  function send(w, data) {
    if (w?.readyState === 1 && w.bufferedAmount < 64000)
      w.send(JSON.stringify(data));
  }
  function attach(w) {
    let r, i;
    w.on("pong", () => {
      w.alive = true;
    });
    function seat(room, idx) {
      r = room;
      i = idx;
      r.ws[i] = w;
      r.input[i] = { x: 0, y: 0 };
      send(w, { seat: i, key: r.key, token: r.tokens[i], lan });
    }
    const unpack = reader();
    w.on("message", (raw, binary) => {
      let a;
      try {
        if (binary && (!r || raw.length > 48)) return;
        a = binary ? unpack(raw) : JSON.parse(raw);
      } catch {
        return;
      }
      if (!a || typeof a !== "object") return;
      if (!r) {
        if (a.cmd === "quick") {
          const waiting = Array.from(rooms.values()).filter(
            (r) => r.ws[0] && !r.solo && !r.ws[1] && !r.reserved && !r.match,
          );
          if (waiting.length === 1) seat(waiting[0], 1);
          else send(w, { error: "Enter the host’s four digits" });
          return;
        }
        if (a.cmd === "host" || a.cmd === "solo") {
          if (rooms.size >= 50) return send(w, { error: "Server full" });
          let key;
          do {
            key = String(Math.floor(1000 + Math.random() * 9000));
          } while (rooms.has(key));
          const room = {
            key,
            ws: [],
            input: [],
            edge: [{}, {}],
            tokens: [randomUUID(), randomUUID()],
            solo: a.cmd === "solo",
            mode: 2,
            min: 3,
          };
          rooms.set(key, room);
          seat(room, 0);
        } else {
          let room = rooms.get(a.key);
          if (!room) return send(w, { error: "Room unavailable" });
          let idx = room.tokens.indexOf(a.token);
          if (idx >= 0) {
            room.ws[idx]?.close();
            seat(room, idx);
          } else if (
            !room.solo &&
            !room.ws[1] &&
            !room.match &&
            !room.reserved &&
            a.cmd === "join"
          )
            seat(room, 1);
          else send(w, { error: "Seat unavailable" });
        }
        return;
      }
      if (w !== r.ws[i]) return;
      if (a.cmd === "input") {
        let limit = (x, v) =>
          Number.isFinite(x) ? Math.max(-v, Math.min(x, v)) : 0;
        let u = { x: limit(a.x, 1), y: limit(a.y, 1) };
        if (Number.isFinite(a.ax) && Number.isFinite(a.ay)) {
          u.ax = limit(a.ax, 1200);
          u.ay = limit(a.ay, 700);
        }
        for (let k of ["fire", "jump", "pass", "dash", "tackle"]) u[k] = !!a[k];
        for (let k of ["fire", "jump", "dash", "pass", "tackle"])
          if (u[k] && !r.input[i][k]) r.edge[i][k] = true;
        r.input[i] = u;
      }
      if (a.cmd === "ping" && Number.isFinite(a.sent))
        send(w, { pong: a.sent });
      if (i) return;
      if (a.cmd === "menu") {
        r.match = null;
        r.edge = [{}, {}];
        return;
      }
      if (r.match?.winner === -1) return;
      if (
        a.cmd === "pick" &&
        Number.isInteger(a.mode) &&
        modes[a.mode] &&
        [2, 3, 5].includes(a.min)
      ) {
        r.mode = a.mode;
        r.min = a.min;
      }
      if (a.cmd === "start" && (r.solo || r.ws[1])) {
        r.match = create(r.mode, r.min);
        r.edge = [{}, {}];
      }
    });
    w.on("close", () => {
      if (r && r.ws[i] === w) {
        r.ws[i] = null;
        r.reserved = true;
        r.expires = Date.now() + 30000;
      }
    });
  }
  let last = performance.now(),
    acc = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    acc += Math.min(100, now - last);
    last = now;
    let steps = Math.floor((acc * 60) / 1000);
    acc -= (steps * 1000) / 60;
    for (const r of rooms.values()) {
      let ready = !!(r.ws[0] && (r.solo || r.ws[1]));
      if (ready) {
        r.expires = 0;
        r.reserved = false;
      }
      if (!ready && r.expires && Date.now() > r.expires) {
        rooms.delete(r.key);
        for (let w of r.ws) {
          send(w, { error: "Room expired" });
          w?.close();
        }
        continue;
      }
      if (r.match && ready)
        for (let j = 0; j < steps; j++) {
          tick(
            r.match,
            r.input.map((v, i) => ({ ...v, ...r.edge[i] })),
          );
          r.edge = [{}, {}];
        }
      let data = {
        ready,
        solo: r.solo,
        mode: r.mode,
        min: r.min,
        game: r.match || null,
      };
      for (let w of r.ws) send(w, data);
    }
  }, 1000 / 30);

  return { attach, stop: () => clearInterval(timer) };
}
