import { pitch } from "./pitch.js";
const c = pitch.getContext("2d"),
  { sin, cos, PI, min, max, abs } = Math;
const width = (y) => min(1.58, 1.145 + 0.001 * y);
function map(x, y) {
  return [836 + (x - 500) * width(y), 285 + 0.6 * y + 0.0008 * y * y];
}
export function target(e) {
  const r = pitch.getBoundingClientRect(),
    Y = ((e.clientY - r.top) * 941) / r.height;
  const y = (Math.sqrt(max(0, 0.36 + 0.0032 * (Y - 285))) - 0.6) / 0.0016;
  return [500 + (((e.clientX - r.left) * 1672) / r.width - 836) / width(y), y];
}
const ink = "#231839",
  white = "#fffaf2";
function oval(x, y, w, h, f, l = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * PI);
  c.fillStyle = f;
  c.fill();
  if (l) {
    c.lineWidth = l;
    c.strokeStyle = ink;
    c.stroke();
  }
}
function line(x, y, u, v, f, w) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.lineWidth = w;
  c.strokeStyle = f;
  c.stroke();
}
function shade(y, h, a, b) {
  let g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
function player(p, index, t, lead, active) {
  const side = index % 2,
    team = side ? "#00eddc" : "#ff414c",
    black = "#151328";
  const facing = cos(p.heading ?? (side ? PI : 0)) < 0 ? -1 : 1;
  const stride = (p.stride || 0) + (lead * Math.hypot(p.vx, p.vy)) / 22;
  const pace = min(1, Math.hypot(p.vx, p.vy) / 220);
  const step = sin(stride) * pace,
    kick = sin((PI * max(0, (p.swing || 0) - lead)) / 0.26);
  const bob = abs(step) * 6 + sin(t * 0.005 + index) * 1.4;
  c.save();
  c.scale(facing, 1);
  c.translate(0, -52 - bob);
  c.rotate(p.slide ? 0.65 : p.stun ? -0.25 : pace * 0.12);
  for (const d of [-1, 1]) {
    const swing = d * step,
      lift = max(0, d * cos(stride)) * pace,
      shoot = d === 1 ? kick : 0;
    const footX = d * 11 + swing * 23 + shoot * 37,
      footY = 43 - lift * 16 - shoot * 34 + bob;
    const kneeX = d * 7 + swing * 13 + lift * 13 + shoot * 17;
    line(0, 0, kneeX, 20 - shoot * 10, black, 14);
    line(kneeX, 20 - shoot * 10, footX, footY, black, 13);
    line(footX - 4, footY, footX + 10, footY, black, 17);
    line(footX - 4, footY, footX + 10, footY, team, 9);
    const elbow = d * 23 - swing * 10;
    line(0, -35, elbow, -16, black, 12);
    line(elbow, -16, d * 30 - swing * 16, -12 - 16 * abs(step), black, 12);
  }
  line(0, -40, 0, 0, black, 27);
  line(0, -36, 0, -9, team, 22);
  c.save();
  c.scale(facing, 1);
  c.font = "23px Arc";
  c.fillStyle = white;
  c.textAlign = "center";
  c.fillText(String([7, 9, 4, 5, 11, 10][index]), 0, -14);
  c.restore();
  oval(2, -69, 30, 30, black);
  for (const x of [2, 22]) {
    oval(x, -66, 4.5, 8, white);
    line(x - 6, -78, x + 6, -74, black, 4);
  }
  const wave = sin(t * 0.014 + index) * 4;
  line(-23, -82, -51 - pace * 12, -77 + wave, black, 12);
  line(-23, -82, -51 - pace * 12, -77 + wave, team, 7);
  line(-24, -82, -43, -65 - wave, team, 6);
  line(-26, -83, 28, -79, black, 13);
  line(-26, -83, 28, -79, team, 8);
  if (active) {
    c.beginPath();
    c.moveTo(-14, -126);
    c.lineTo(14, -126);
    c.lineTo(0, -107);
    c.closePath();
    c.strokeStyle = black;
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = "#fff441";
    c.fill();
  }
  c.restore();
}
export function football(s, t, seat, lead) {
  const w = Math.round(pitch.clientWidth * min(devicePixelRatio, 1.65));
  if (pitch.width !== w) {
    pitch.width = w;
    pitch.height = Math.round((w * 941) / 1672);
  }
  c.setTransform(w / 1672, 0, 0, w / 1672, 0, 0);
  c.clearRect(0, 0, 1672, 943);
  c.lineCap = "round";
  const actors = [...s.p, s.b].map((p, i) => ({
    p,
    i,
    pos: map(p.x + p.vx * lead, p.y + p.vy * lead),
  }));
  for (let {
    p,
    i,
    pos: [x, y],
  } of actors) {
    oval(
      x + 6,
      y,
      i === s.p.length ? 24 : 52,
      i === s.p.length ? 9 : 17,
      "#11312266",
    );
    if (i === s.control[seat]) {
      oval(x, y, 56, 19, "#ffffff18");
      c.strokeStyle = "#fff679";
      c.lineWidth = 5;
      c.stroke();
      if (s.owner === i) {
        for (let j = 1; j <= 9; j++) {
          let d = 40 + j * 17;
          oval(
            ...map(p.x + cos(p.aim) * d, p.y + sin(p.aim) * d),
            6,
            5,
            j <= 9 * p.charge ? "#ffdf25" : white,
            1,
          );
        }
      }
    }
  }
  for (let {
    p,
    i,
    pos: [x, y],
  } of actors.sort((a, b) =>
    a.i === s.p.length ? 1 : b.i === s.p.length ? -1 : a.pos[1] - b.pos[1],
  )) {
    c.save();
    c.translate(x, y);
    const z = 0.74 + p.y * 0.00075;
    c.scale(z, z);
    if (i < s.p.length) player(p, i, t, lead, i === s.control[seat]);
    else {
      c.translate(0, -21);
      oval(0, 0, 23, 23, shade(-16, 39, white, "#9da3c1"), 4);
      c.rotate((p.x + p.y) / 21);
      for (let j = 0; j < 5; j++) {
        c.rotate(PI * 0.4);
        oval(0, -19, 6, 4, ink);
        line(0, -6, 0, -17, ink, 1.5);
      }
      oval(0, 0, 8, 8, ink);
    }
    c.restore();
  }
}
