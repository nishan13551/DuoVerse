import { create, tick } from "../match.js";
export class Practice {
  constructor() {
    this.readyState = 1;
    this.bufferedAmount = 0;
    this.state = { mode: 2, min: 3, solo: true, ready: true, game: null };
    this.input = { x: 0, y: 0 };
    this.edge = {};
    queueMicrotask(() => this.onopen());
    let last = performance.now(),
      acc = 0;
    setInterval(() => {
      const now = performance.now();
      acc += Math.min(100, now - last);
      last = now;
      if (!this.state.game) {
        acc = 0;
        return;
      }
      while (acc >= 1000 / 60) {
        tick(this.state.game, [{ ...this.input, ...this.edge }]);
        this.edge = {};
        acc -= 1000 / 60;
      }
      this.emit(this.state);
    }, 1000 / 30);
  }
  emit(a) {
    this.onmessage({ data: JSON.stringify(a) });
  }
  send(str) {
    const a = JSON.parse(str),
      s = this.state;
    switch (a.cmd) {
      case "solo":
        this.emit({ seat: 0, key: "CPU", token: "practice" });
        break;
      case "pick":
        s.mode = a.mode;
        s.min = a.min;
        break;
      case "start":
        s.game = create(s.mode, s.min);
        break;
      case "menu":
        s.game = null;
        this.input = { x: 0, y: 0 };
        this.edge = {};
        break;
      case "input":
        for (let k of ["fire", "jump", "dash", "pass", "tackle"])
          if (a[k] && !this.input[k]) this.edge[k] = true;
        this.input = a;
        return;
      default:
        return;
    }
    this.emit(s);
  }
}
