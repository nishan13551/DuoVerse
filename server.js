import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { assets } from "./bundle.js";
import { serveRooms } from "./rooms.js";
import { networkInterfaces } from "node:os";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import QR from "qrcode";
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
wss.on("connection", serveRooms({ rooms, lan, randomUUID }).attach);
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
