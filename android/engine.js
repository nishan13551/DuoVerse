import { serveRooms } from "../rooms.js";
const bridge = window.LanEngine;
const peers = new Map();
const hub = serveRooms({
  rooms: new Map(),
  lan: bridge.address(),
  randomUUID: () => bridge.token(),
});
setInterval(() => {
  for (const [id, event, payload] of JSON.parse(bridge.poll())) {
    if (event === "open") {
      const handlers = new Map();
      peers.set(id, handlers);
      hub.attach({
        readyState: 1,
        bufferedAmount: 0,
        on: (name, callback) => handlers.set(name, callback),
        send: (value) => bridge.send(id, value),
        close: () => bridge.disconnect(id),
      });
    } else {
      const handlers = peers.get(id);
      if (event === "close") {
        handlers?.get("close")?.();
        peers.delete(id);
      } else {
        handlers?.get("message")?.(
          event === "binary" ? Uint8Array.from(payload) : payload,
          event === "binary",
        );
      }
    }
  }
}, 16);
bridge.ready();
