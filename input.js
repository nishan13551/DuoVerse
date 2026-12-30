import { schema, t } from "@colyseus/schema";
import { InputEncoder, InputDecoder } from "@colyseus/schema/input";
const Controls = schema({
  x: t.float32(),
  y: t.float32(),
  ax: t.float32(),
  ay: t.float32(),
  buttons: t.uint8(),
});
const actions = ["fire", "jump", "pass", "dash", "tackle"];
export function writer() {
  const state = new Controls(),
    encoder = new InputEncoder(state);
  return (input) => {
    state.x = input.x;
    state.y = input.y;
    state.ax = input.ax ?? 0;
    state.ay = input.ay ?? 0;
    state.buttons = actions.reduce(
      (v, k, i) => (input[k] ? v | (1 << i) : v),
      input.ax == null ? 0 : 32,
    );
    return encoder.encode();
  };
}
export function reader() {
  const decoder = new InputDecoder(new Controls());
  return (buf) => {
    const { x, y, ax, ay, buttons } = decoder.decode(buf);
    const u = { cmd: "input", x, y };
    if (buttons & 32) Object.assign(u, { ax, ay });
    actions.forEach((k, i) => (u[k] = !!(buttons & (1 << i))));
    return u;
  };
}
