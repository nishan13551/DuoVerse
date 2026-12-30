import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { assets } from "./bundle.js";
import { reader } from "./input.js";
import { networkInterfaces } from "node:os";
import { randomUUID, randomInt } from "node:crypto";
import { WebSocketServer } from "ws";
import QR from "qrcode";
import { create, tick } from "./match.js";
import { modes } from "./public/modes.js";
const port = Number(process.env.PORT || 8790),
  rooms = new Map();
const urls = [
  "localhost",
  "127.0.0.1",
  ...Object.values(networkInterfaces())
    .flat()
    .filter((x) => x.family === "IPv4" && !x.internal)
    .map((x) => x.address),
].map((ip) => "http://" + ip + ":" + port);
import { createSocket } from "node:dgram";
const discovery = createSocket("udp4");
discovery.on("error", (error) => {
  console.warn(
    "Wi-Fi discovery unavailable. Use the room link.",
    error.message,
  );
  discovery.close();
});
discovery.on("message", (packet, peer) => {
  if (!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(peer.address))
    return;
  if (packet.length !== 52) return;
  const query = packet.toString("utf8");
  if (/^DuoVerse\/1 find [a-f0-9-]{36}$/.test(query))
    discovery.send(
      query.replace(" find ", " here "),
      peer.port,
      peer.address,
      () => {},
    );
});
const files = assets();
const lan =
  urls.find((url) =>
    /^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url),
  ) ||
  urls[2] ||
  urls[0];
const server = createServer((req, res) => {
  if (req.url === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  let path = req.url === "/" ? "/index.html" : req.url;
  if (/^\/invite\/\d{4}\.svg$/.test(path)) {
    const key = path.split("/")[2].split(".")[0];
    if (rooms.has(key)) {
      res.setHeader("Content-Type", "image/svg+xml");
      const base =
        urls.find(
          (u) =>
            u === "http://" + req.headers.host &&
            !/localhost|127\.0\.0\.1/.test(u),
        ) || lan;
      QR.toString(base + "/#join=" + key, { type: "svg", margin: 1 }).then(
        (svg) => res.end(svg),
        () => res.end(),
      );
      return;
    }
  }
  if (!files.has(path)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    {
      txt: "text/plain",
      css: "text/css",
      html: "text/html",
      js: "application/javascript",
      png: "image/png",
      ttf: "font/ttf",
    }[path.split(".").pop()],
  );
  res.end(files.get(path));
});
const wss = new WebSocketServer({
  server,
  maxPayload: 1024,
  verifyClient: ({ origin }) => urls.includes(origin),
});
function send(w, data) {
  if (w?.readyState === 1 && w.bufferedAmount < 64000)
    w.send(JSON.stringify(data));
}
wss.on("connection", (w) => {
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
          key = String(randomInt(1000, 10000));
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
    if (a.cmd === "ping" && Number.isFinite(a.sent)) send(w, { pong: a.sent });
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
});
let last = performance.now(),
  acc = 0;
setInterval(() => {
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
// Half-open Wi-Fi connections otherwise keep simulating stale input.
setInterval(() => {
  for (const client of wss.clients) {
    if (client.alive === false) client.terminate();
    else {
      client.alive = false;
      client.ping();
    }
  }
}, 5000).unref();
server.listen(port, "0.0.0.0", async () => {
  discovery.bind(port);
  console.log(
    "DuoVerse • Open the same LAN address on both devices\n" + urls.join("\n"),
  );
  if (process.env.DUO_OPEN === "1" && process.platform === "win32")
    execFile("rundll32.exe", ["url.dll,FileProtocolHandler", urls[0]]);
  if (urls[2])
    console.log(await QR.toString(lan, { type: "terminal", small: true }));
});
