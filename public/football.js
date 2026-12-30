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
function player(p, i, t, lead) {
  const team = i ? "#08f3dc" : "#ff583e",
    dark = i ? "#036582" : "#b31448",
    skin = i ? "#ffbc74" : "#df8653";
  const step = p.walking ? sin(p.stride + lead * 11) : 0,
    kick = sin((PI * (p.swing || 0)) / 0.26);
  const facing = cos(p.heading ?? (i ? PI : 0)) < 0 ? -1 : 1;
  c.save();
  c.scale(facing, 1);
  c.translate(0, -abs(step) * 7 + sin(t * 0.005) * 1.6);
  c.rotate(p.slide ? 0.52 : p.stun ? -0.24 : p.walking ? 0.1 : 0);
  for (let d of [1, -1]) {
    const x = d * (14 + step * 17) + (d === 1 ? kick * 37 : 0),
      y = -10 - abs(step) * 5 - (d === 1 ? kick * 24 : 0);
    line(d * 12, -48, x, y, ink, 23);
    line(d * 12, -44, x, y, white, 16);
    oval(x + 4, y, 18, 10, ink, 3);
    line(x - 7, y + 5, x + 17, y + 5, team, 4);
    line(x, y - 4, x + 6, y - 4, white, 3);
    let hand = d * (35 - step * 10);
    line(d * 20, -80, hand, -53, ink, 21);
    line(d * 20, -80, hand, -53, skin, 14);
    oval(hand, -52, 10, 11, skin, 3);
    oval(d * 23, -77, 13, 14, team, 3);
  }
  oval(0, -47, 29, 16, ink);
  oval(0, -70, 29, 29, shade(-90, 46, team, dark), 4);
  line(-20, -55, 19, -55, team, 4);
  c.font = "27px Arc";
  c.textAlign = "center";
  c.fillStyle = white;
  c.save();
  c.scale(facing, 1);
  c.fillText(i ? "9" : "7", 5 * facing, -59);
  c.restore();
  c.translate(2, -126);
  c.rotate(-0.07 + step * 0.06);
  oval(-40, 6, 11, 14, skin, 4);
  oval(0, 0, 46, 42, shade(-20, 60, "#ffcf8a", skin), 5);
  oval(1, 29, 25, 7, "#af483640");
  for (let x of [-10, 30]) {
    oval(x, 4, 10, 13, white);
    oval(x + 3, 4, 6, 11, ink);
    oval(x + 5, 0, 2.5, 3, white);
    line(x - 10, x < 0 ? -16 : -11, x + 9, x < 0 ? -11 : -16, ink, 6);
  }
  line(7, 23, 21, 21, ink, 5);
  line(9, 22, 18, 21, white, 2);
  oval(-12, -32, 43, 19, ink);
  oval(-36, -12, 10, 26, ink);
  for (let j = 0; j < 6; j++) {
    const x = j * 15 - 39,
      y = -30 - 12 * sin(j * 0.62) - (i ? j * 2 : 0);
    oval(
      x,
      y,
      16,
      i ? 16 : 19,
      shade(y - 16, 25, i ? "#514079" : "#653545", ink),
    );
    oval(x - 3, y - 10, 6, 2, "#ffffff24");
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
    oval(x + 6, y, i === 2 ? 24 : 52, i === 2 ? 9 : 17, "#11312266");
    if (i === seat) {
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
    a.i === 2 ? 1 : b.i === 2 ? -1 : a.pos[1] - b.pos[1],
  )) {
    c.save();
    c.translate(x, y);
    const z = 0.74 + p.y * 0.00075;
    c.scale(z, z);
    if (i < 2) player(p, i, t, lead);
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
