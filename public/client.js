import { writer } from "../input.js";
import { Practice } from "./offline.js";
document.documentElement.classList.toggle(
  "touch",
  navigator.maxTouchPoints > 0,
);
let pack, origin, shoot;
const app = location.origin === "http://127.0.0.1:8791";
import { modes } from "./modes.js";
import { render, aimAt } from "./view.js";
const $ = (id) => document.getElementById(id);

let ws,
  seat = 0,
  room,
  state,
  game,
  tab = 0,
  prev = "",
  input = {},
  keys = {},
  joy = [0, 0],
  pointer = null,
  aim = null;
const send = (data) => {
  if (ws?.readyState === 1 && ws.bufferedAmount < 5000) {
    const payload =
      data.cmd === "input" && !(ws instanceof Practice)
        ? pack(data)
        : JSON.stringify(data);
    if (payload.length) ws.send(payload);
  }
};
let searching = false;
async function connect(init) {
  if (ws && ws.readyState < 2) return;
  const solo = app && init.cmd === "solo";
  let host = location.host;
  if (app && init.cmd === "host") {
    location.assign("/start-host");
    return;
  }
  if (app && !solo) {
    let ip = $("ip").value.trim();
    if ($("ip").hidden) {
      if (searching) return;
      if (!$("servers").hidden) ip = $("servers").value;
      else {
        searching = true;
        $("error").textContent = "Finding DuoVerse on Wi-Fi…";
        let hosts = [];
        try {
          const result = await fetch("/discover", { cache: "no-store" });
          if (result.ok)
            hosts = (await result.text()).split(",").filter(Boolean);
        } catch {}
        searching = false;
        if (ws?.readyState === 1 || !$("ip").hidden) return;
        if (!hosts.length) {
          $("error").textContent =
            "No host found. Ask your friend to host on the same Wi-Fi, or enter their IP.";
          return;
        }
        if (hosts.length > 1) {
          $("servers").options.length = 0;
          $("servers").append(...hosts.map((h) => new Option(h, h)));
          $("servers").hidden = false;
          $("error").textContent = "Choose the host and tap again.";
          return;
        }
        ip = hosts[0];
      }
    }
    if (
      !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) ||
      ip.split(".").length !== 4 ||
      ip.split(".").some((n) => !/^(0|[1-9]\d{0,2})$/.test(n) || +n > 255)
    ) {
      $("error").textContent = "Enter the host’s local IP, or choose Practice";
      return;
    }
    host = ip + ":8790";
    localStorage.hostIP = ip;
    const action = init.cmd === "join" ? "join=" + init.key : init.cmd;
    location.assign("http://" + host + "/#" + action);
    return;
  }
  $("error").textContent = "";
  pack = writer();
  ws = solo ? new Practice() : new WebSocket("ws://" + host);
  ws.onopen = () => send(init);
  ws.onclose = () => {
    reset();
    if (room) {
      $("banner").textContent = "Reconnecting…";
      setTimeout(() => connect({ cmd: "join", ...room }), 800);
    } else $("error").textContent ||= "Check the host connection";
  };
  ws.onmessage = (e) => {
    const a = JSON.parse(e.data);
    if (a.pong != null) {
      return;
    }
    if (a.error) {
      room = null;
      sessionStorage.removeItem("duo");
      $("error").textContent = a.error;
      ws.close();
      $("home").hidden = false;
      $("play").hidden = $("lobby").hidden = true;
      return;
    }
    if (a.token) {
      seat = a.seat;
      room = { key: a.key, token: a.token };
      if (!(ws instanceof Practice)) sessionStorage.duo = JSON.stringify(room);
      if (location.hash === "#phonehost")
        history.replaceState(null, "", location.pathname);
      if (!seat && init.cmd !== "solo" && a.lan) {
        const base = app
          ? "http://" + host
          : /localhost|127\.0\.0\.1/.test(location.hostname)
            ? a.lan
            : location.origin;
        const field = $("invite").querySelector("input");
        field.value = base + "/#join=" + a.key;
        field.onclick = () => {
          field.select();
          document.execCommand("copy");
        };
        $("invite").querySelector("img").onerror = (e) => {
          e.target.hidden = true;
        };
        $("invite").querySelector("img").src =
          (app ? base : "") + "/invite/" + a.key + ".svg";
      }
      $("code").textContent = "Room " + a.key;
      prev = "";
      return;
    }
    if (a.game?.m !== game?.m || a.game?.turn !== game?.turn) reset();
    state = a;
    receiveFrame(a.game);
    game = a.game;

    const tag = [a.mode, a.min, a.ready, !!game, seat].join();
    if (tag !== prev) {
      $("home").hidden = true;
      $("lobby").hidden = !!game;
      $("play").hidden = !game;
      prev = tag;
      tab = +(a.mode >= 7);
      menu();
    }
    if (game) {
      const key = [
        game.m,
        game.turn,
        game.owner,
        game.winner,
        game.hold > 0,
        game.notice,
        game.extra,
        Math.ceil(game.left),
        ...game.score.map(Math.floor),
        state.ready,
        seat,
      ].join();
      if (key !== lastHud) {
        lastHud = key;
        hud();
      }
    } else lastHud = "";
  };
}
const saved = location.hash === "#phonehost" ? null : sessionStorage.duo;
$("manual").hidden = !app;
$("manual").onclick = () => {
  $("servers").hidden = true;
  $("ip").hidden = !$("ip").hidden;
  $("manual").textContent = $("ip").hidden ? "Enter host IP" : "Auto find";
  $("error").textContent = "";
};
if (app) $("ip").value = localStorage.hostIP || "";
$("quick").onclick = () => connect({ cmd: "quick" });
if (location.hash === "#phonehost" && location.hostname === "127.0.0.1")
  sessionStorage.phoneHost = "1";
const invited = location.hash.match(/^#join=(\d{4})$/)?.[1];
if (invited && JSON.parse(saved || "null")?.key !== invited)
  connect({ cmd: "join", key: invited });
else if (
  !app &&
  !saved &&
  ["#host", "#phonehost", "#quick"].includes(location.hash)
)
  connect({
    cmd: location.hash === "#phonehost" ? "host" : location.hash.slice(1),
  });
else if (saved) {
  room = JSON.parse(saved);
  connect({ cmd: "join", ...room });
}
$("host").onclick = () => connect({ cmd: "host" });
$("solo").onclick = () => connect({ cmd: "solo" });
$("join").onsubmit = (e) => {
  e.preventDefault();
  connect({ cmd: "join", key: e.target.elements[0].value });
};
function leave() {
  sessionStorage.removeItem("duo");
  if (sessionStorage.phoneHost) {
    sessionStorage.removeItem("phoneHost");
    location.assign("http://127.0.0.1:8791/");
    return;
  }
  room = null;
  history.replaceState(null, "", location.pathname);
  location.reload();
}
document.querySelector(".exit").onclick = leave;
$("back").onclick = () => (seat ? leave() : send({ cmd: "menu" }));
$("start").onclick = $("again").onclick = () => send({ cmd: "start" });
$("minutes").onchange = () => pick(state.mode);
function pick(mode) {
  send({ cmd: "pick", mode, min: +$("minutes").value });
}
for (let [i, id] of ["soccer", "battle"].entries())
  $(id).onclick = () => {
    tab = i;
    menu();
  };
function menu() {
  const { mode, min, ready, solo } = state;
  $("invite").hidden = !!seat || ready || solo;
  $("status").textContent = solo
    ? "Practice"
    : ready
      ? "2 connected"
      : "Waiting for rival";
  $("soccer").className = tab ? "" : "selected";
  $("battle").className = tab ? "selected" : "";
  $("minutes").value = min;
  $("minutes").hidden = ![0, 2, 3, 6].includes(mode);
  $("minutes").disabled = !!seat;
  $("start").disabled = !ready || !!seat;
  $("start").textContent = seat ? "Host starts" : "Play";
  $("rules").textContent = modes[mode].join(" • ");
  $("cards").textContent = "";
  modes.forEach(([title], i) => {
    if (i >= 7 !== !!tab) return;
    let el = document.createElement("button");
    el.innerHTML =
      "<em>" +
      [
        "⚽",
        "🥅",
        "🤸",
        "⚡",
        "🎯",
        "🏆",
        "👟",
        "🔫",
        "🌀",
        "👑",
        "🚩",
        "☄️",
        "🥊",
      ][i] +
      "</em>" +
      title;
    el.style.setProperty(
      "--t",
      [
        "#117d93",
        "#d65339",
        "#6a38c7",
        "#b5317a",
        "#1859ae",
        "#ad5e10",
        "#14805c",
      ][i % 7],
    );
    if (mode === i) el.className = "selected";
    el.onclick = () => pick(i);
    el.disabled = !!seat;
    $("cards").append(el);
  });
}
function hud() {
  const s = game,
    m = s.m,
    pen = m === 1 || m === 4,
    stick = m === 2;
  const time = Math.ceil(s.left);
  const mid = pen
    ? "Kick " + (s.turn + 1)
    : m >= 7
      ? m === 9
        ? "Hold 20s"
        : m === 10
          ? "First to 3"
          : "First to 5"
      : s.extra || m === 5
        ? "Golden goal"
        : Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
  $("score").textContent =
    "Coral  " +
    Math.floor(s.score[0]) +
    "    /   " +
    mid +
    "   /    " +
    Math.floor(s.score[1]) +
    "  Teal";
  $("banner").textContent = !state.ready
    ? "Reconnecting…"
    : s.winner >= 0
      ? s.winner === seat
        ? "You win!"
        : "Rival wins!"
      : s.hold > 0
        ? s.notice
        : "";
  $("again").hidden = s.winner < 0 || !!seat;
  $("back").textContent = seat ? "Leave" : "Menu";
  let [dash, jump, fire] = $("actions").children;
  dash.hidden = stick || m === 4;
  dash.textContent = pen ? "Dive" : "Dash";
  jump.hidden = pen || m >= 7;
  jump.textContent = stick
    ? "Jump"
    : m === 6 && s.owner % 2 === seat
      ? "Pass"
      : "Tackle";
  fire.hidden = m === 11;
  fire.textContent = stick ? "Kick" : m >= 7 ? "Fire" : "Shoot";
  $("hint").textContent =
    (seat ? "Teal" : "Coral") +
    "   •   " +
    (stick
      ? "A D move   /   W jump   /   Space kick"
      : pen
        ? s.turn % 2 === seat
          ? "Aim with mouse   /   Hold Space and release"
          : m === 4
            ? "Watch your rival"
            : "A D move   /   Shift dive"
        : m >= 7
          ? "WASD move   /   Mouse fire   /   Shift dash"
          : "WASD move   /   Hold Space to shoot   /   Shift dash   /   E tackle" +
            (m === 6 ? "   /   F pass" : ""));
}
function reset() {
  keys = {};
  input = {};
  joy = [0, 0];
  pointer = null;
  aim = origin = shoot = null;
  $("pad").style.cssText = "";
  $("pad").firstChild.style.transform = "";
}
function transmit() {
  if (!game) return;
  const held = (k) => !!keys[k];
  let x = joy[0] + held("KeyD") - held("KeyA"),
    y = joy[1] + held("KeyS") - held("KeyW");
  const data = {
    cmd: "input",
    x,
    y,
    fire: held("Space") || !!input.fire,
    jump: held("KeyW") || !!input.jump,
    dash: held("ShiftLeft") || !!input.dash,
    tackle: held("KeyE") || (!!input.jump && !input.pass),
    pass: held("KeyF") || (!!input.jump && input.pass),
  };
  if (aim) [data.ax, data.ay] = aim;
  send(data);
}
setInterval(transmit, 33);
setInterval(() => {
  if (room) send({ cmd: "ping", sent: performance.now() });
}, 1500);
onkeydown = (e) => {
  if (game && !e.repeat) {
    if (e.code === "Space") e.preventDefault();
    keys[e.code] = true;
    transmit();
  }
};
onkeyup = (e) => {
  keys[e.code] = false;
  transmit();
};
window.onblur = () => {
  reset();
  transmit();
};
function move(e) {
  if (shoot?.id === e.pointerId) {
    aim = [
      seat ? 0 : 1000,
      280 + Math.max(-43, Math.min(43, (e.clientY - shoot.y) * 1.25)),
    ];
    return;
  }
  if (pointer === e.pointerId) {
    let r = $("pad").getBoundingClientRect(),
      x = e.clientX - r.x - r.width / 2,
      y = e.clientY - r.y - r.height / 2;
    const radius = r.width * 0.34,
      d = Math.hypot(x, y);
    const power = Math.min(1, Math.max(0, (d / radius - 0.085) / 0.915));
    joy = [(x / (d || 1)) * power, (y / (d || 1)) * power];
    if (d > radius && origin) {
      origin.x += x * (1 - radius / d);
      origin.y += y * (1 - radius / d);
      place();
    }
    $("pad").firstChild.style.transform =
      "translate(" + joy[0] * 75 + "%," + joy[1] * 75 + "%)";
  } else if (game && e.target.tagName === "CANVAS" && game.m !== 2)
    aim = aimAt(e);
}
$("play").onpointermove = move;
$("play").onpointerdown = (e) => {
  let k = e.target.dataset.key;
  if (k) {
    input[k] = true;
    if (k === "jump") input.pass = game.m === 6 && game.owner % 2 === seat;
    if (k === "fire" && [0, 6].includes(game.m))
      shoot = { id: e.pointerId, y: e.clientY };
  } else if (
    pointer === null &&
    (e.target.closest("#pad") ||
      (e.pointerType === "touch" &&
        ![1, 4].includes(game.m) &&
        e.clientX < innerWidth * 0.46 &&
        !e.target.closest("button")))
  ) {
    pointer = e.pointerId;
    const r = $("pad").getBoundingClientRect();
    origin = e.target.closest("#pad")
      ? { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      : { x: e.clientX, y: e.clientY };
    place();
  } else if (e.target.tagName === "CANVAS" && e.pointerType === "mouse")
    input.fire = true;
  else if (e.target.tagName !== "CANVAS") return;
  e.target.setPointerCapture(e.pointerId);
  move(e);
  transmit();
};
$("play").onpointerup = $("play").onpointercancel = (e) => {
  if (pointer === e.pointerId) {
    pointer = origin = null;
    $("pad").style.cssText = "";
    joy = [0, 0];
    $("pad").firstChild.style.transform = "";
  } else if (e.target.dataset.key) input[e.target.dataset.key] = false;
  else if (e.target.tagName === "CANVAS") input.fire = false;
  transmit();
  if (shoot?.id === e.pointerId) {
    shoot = null;
  }
};
function place() {
  const pad = $("pad"),
    r = pad.offsetWidth / 2;
  origin.x = Math.max(r + 10, Math.min(innerWidth * 0.46 - r, origin.x));
  origin.y = Math.max(r + 10, Math.min(innerHeight - r - 10, origin.y));
  Object.assign(pad.style, {
    left: origin.x - r + "px",
    top: origin.y - r + "px",
    bottom: "auto",
  });
}
let lastHud = "";
const snapshots = [];
let offset = 0;
function receiveFrame(next) {
  const now = performance.now() / 1000;
  if (
    !next ||
    !game ||
    next.m !== game.m ||
    next.turn !== game.turn ||
    !state.ready ||
    next.hold > 0 ||
    next.winner >= 0 ||
    next.t < game.t ||
    next.t - game.t > 0.15
  ) {
    snapshots.length = 0;
    return;
  }
  const observed = now - next.t;
  // Follow the simulation clock without snapping to individual packet arrivals.
  if (!snapshots.length || Math.abs(observed - offset) > 0.12) {
    snapshots.length = 0;
    offset = observed;
  } else {
    offset += Math.max(-0.002, Math.min(0.002, (observed - offset) * 0.08));
  }
  if (snapshots[snapshots.length - 1]?.t !== next.t) snapshots.push(next);
  if (snapshots.length > 8) snapshots.shift();
}
function betweenFrames(previous, currentFrame, time) {
  if (!previous || time >= currentFrame.t) return currentFrame;
  const mix = Math.max(0, (time - previous.t) / (currentFrame.t - previous.t));
  function blend(current, old) {
    if (!old || Math.hypot(current.x - old.x, current.y - old.y) > 115)
      return current;
    const out = { ...current };
    for (const k of ["x", "y", "stride", "swing", "spin", "angle"]) {
      if (Number.isFinite(old[k]) && Number.isFinite(current[k]))
        out[k] = old[k] + (current[k] - old[k]) * mix;
    }
    return out;
  }
  return {
    ...currentFrame,
    t: time,
    p: currentFrame.p.map((p, i) => blend(p, previous.p[i])),
    b: blend(currentFrame.b, previous.b),
  };
}
function frame(t) {
  if (game) {
    const time = t / 1000 - offset - 0.038;
    while (snapshots.length > 1 && snapshots[1].t <= time) snapshots.shift();
    const current =
      snapshots.length > 1
        ? betweenFrames(snapshots[0], snapshots[1], time)
        : game;
    const lead =
      snapshots.length === 1 ? Math.min(0.045, Math.max(0, time - game.t)) : 0;
    render(current, t, seat, lead);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
