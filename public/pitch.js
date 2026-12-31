import cubic from "../node_modules/phaser/src/math/easing/cubic/InOut.js";
import back from "../node_modules/phaser/src/math/easing/back/Out.js";
import sine from "../node_modules/phaser/src/math/easing/sine/Out.js";
// Side-on articulated players. The root follows the simulated hip, with
// two-link legs and a rotating shoulder frame for the overhead strike.
export const pitch = document.createElement("canvas");
pitch.hidden = true;
document.getElementById("stage").append(pitch);
const c = pitch.getContext("2d"),
  ink = "#151121",
  white = "#fffdf1",
  yellow = "#ffdc26";
const { sin, cos, PI, abs, min, max, hypot } = Math;
let last = 0,
  history = [],
  smooth = [],
  oldTime = 0;
function paint(fill, w = 0, color = ink) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (w) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
}
function oval(x, y, w, h, col, line = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, PI * 2);
  paint(col, line);
}
function line(coords, col, w) {
  c.beginPath();
  c.moveTo(...coords[0]);
  for (const pair of coords.slice(1)) c.lineTo(...pair);
  paint(null, w, col);
}
function polygon(pts, col, w = 0) {
  c.beginPath();
  for (const p of pts) c.lineTo(...p);
  c.closePath();
  paint(col, w);
}
function rect(x, y, w, h, r, col, l = 0) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else {
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  paint(col, l);
}
function text(value, x, y, size, col, edge = 0) {
  c.font = size + "px Arc, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (edge) {
    c.lineWidth = edge;
    c.strokeStyle = ink;
    c.strokeText(value, x, y);
  }
  c.fillStyle = col;
  c.fillText(value, x, y);
}
function net(dir) {
  c.save();
  c.translate(dir === 1 ? 0 : 1000, 345);
  c.scale(dir, 1);
  polygon(
    [
      [0, 0],
      [-65, 0],
      [-87, 167],
      [0, 167],
    ],
    "#23205277",
  );
  for (let n = 1; n < 6; n++)
    line(
      [
        [-11 * n, 1],
        [-15 * n, 167],
      ],
      "#ffffffe0",
      2,
    );
  for (let n = 1; n < 12; n++)
    line(
      [
        [-62 - 2 * n, n * 14],
        [0, n * 14],
      ],
      "#ffffffcc",
      2,
    );
  let frame = [
    [-86, 167],
    [-65, 0],
    [0, 0],
    [0, 167],
  ];
  line(frame, ink, 15);
  line(frame, white, 9);
  c.restore();
}
function athlete(p, i, time) {
  const color = i ? "#00cebf" : "#ff423e",
    shade = i ? "#008f96" : "#ca1d40";
  const speed = min(abs(p.vx) / 290, 1),
    stride = sin(p.stride || 0) * speed * p.face;
  const airborne = p.y < 463.9,
    squash = sin((PI * (p.land || 0)) / 0.14);
  const progress = p.spin ? 1 - p.spin / (p.air ? 0.44 : 0.28) : 0;
  const flip = p.air && p.spin,
    power =
      progress < 0.48
        ? back(progress / 0.48, 1)
        : 1 - cubic((progress - 0.48) / 0.52);
  const bounce = airborne ? 0 : 2 * sin(4 * time + i) + 3 * abs(stride);
  c.save();
  c.translate(p.x, p.y - 3);
  c.scale(1.11 * (p.spin ? p.foot : p.face), 1.07);
  if (flip) c.rotate(-PI * 2 * cubic(progress));
  function leg(j) {
    let a = airborne ? (j === 1 ? -0.48 : 1.12) : stride * j * 0.93 + 0.18 * j;
    let knee = airborne
      ? 0.95
      : max(0, 0.66 * j * cos(p.stride || 0) * speed) + 0.12;
    if (j === 1 && p.spin) {
      a += power * (flip ? 2.35 : 1.7);
      knee *= 1 - power;
    }
    const x = 23 * sin(a),
      y = 23 * cos(a),
      foot = [x + 21 * sin(a - knee), y + 21 * cos(a - knee)];
    line([[0, 0], [x, y], foot], ink, 10);
    c.save();
    c.translate(...foot);
    c.rotate(-a + knee);
    rect(-9, -9, 29, 15, 7, j === 1 ? color : shade, 3);
    line(
      [
        [-5, 4],
        [16, 4],
      ],
      white,
      3,
    );
    line(
      [
        [3, -7],
        [1, -3],
      ],
      white,
      2,
    );
    line(
      [
        [8, -7],
        [6, -3],
      ],
      white,
      2,
    );
    c.restore();
  }
  leg(-1);
  c.save();
  c.translate(0, bounce + 7 * squash);
  c.rotate(((0.15 * p.vx) / 305) * p.face - 0.24 * power);
  function arm(j) {
    let a = airborne ? j * 1.24 : -stride * j * 0.92 + j * 0.45;
    let x = j * 11 + 19 * sin(a),
      y = -30 + 19 * cos(a);
    let hand = [x + 18 * sin(a + 0.94), y + 18 * cos(a + 0.94)];
    line([[j * 9, -29], [x, y], hand], ink, 9);
    oval(...hand, 6, 7, ink);
    line(
      [
        [hand[0] - 4, hand[1] - 3],
        [hand[0], hand[1] - 8],
      ],
      ink,
      5,
    );
  }
  arm(-1);
  rect(-14, -39, 30, 43, 7, color, 4);
  text(i ? "9" : "7", 3, -15, 25, white);
  arm(1);
  const wave = sin(time * 14 + i) * 4;
  for (const offset of [0, 10]) {
    const ribbon = [
      [-20, -70],
      [-38, -73 + offset + wave],
      [-55, -65 + offset - wave],
      [-67, -69 + offset + wave],
    ];
    line(ribbon, ink, 11);
    line(ribbon, offset ? shade : color, 7);
  }
  oval(0, -63, 29, 29, ink);
  c.save();
  c.translate(0, -63);
  c.rotate(0.13);
  rect(-30, -14, 60, 10, 5, color, 2);
  line(
    [
      [-22, -11],
      [8, -11],
    ],
    "#ffffff70",
    2,
  );
  c.restore();
  for (const j of [-1, 1]) {
    c.save();
    c.translate(11 + j * 10, -58);
    c.rotate(0.4 * j);
    oval(0, 0, 3.8, 7, white);
    c.restore();
  }
  c.restore();
  leg(1);
  c.restore();
}
function football(x, y, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(1.08, 1.08);
  const grad = c.createRadialGradient(-7, -9, 2, 0, 0, 22);
  grad.addColorStop(0, "white");
  grad.addColorStop(0.72, white);
  grad.addColorStop(1, "#b6b4bf");
  oval(0, 0, 20, 20, grad, 3);
  c.clip();
  const ring = (r, a) => [r * cos(a), r * sin(a)];
  for (let i = 0; i < 5; i++) {
    const a = (i * PI * 2) / 5;
    line([ring(8, a), ring(16, a)], ink, 1.5);
    polygon(
      [
        ring(15, a),
        ring(18, a - 0.31),
        ring(23, a - 0.25),
        ring(23, a + 0.25),
        ring(18, a + 0.31),
      ],
      ink,
    );
  }
  polygon(
    Array.from({ length: 5 }, (_, i) => ring(8, (i * PI * 2) / 5)),
    ink,
  );
  c.restore();
}
export function drawPitch(s, t, seat, lead) {
  const width = Math.round(
    pitch.clientWidth *
      min(devicePixelRatio, navigator.maxTouchPoints ? 1.25 : 2),
  );
  if (!width) return;
  if (width !== pitch.width || pitch.height !== Math.round(width / 1.73)) {
    pitch.width = width;
    pitch.height = Math.round(width / 1.73);
  }
  c.setTransform(
    width / 1180,
    0,
    0,
    pitch.height / 682,
    (90 * width) / 1180,
    0,
  );
  c.clearRect(-91, 0, 1182, 683);
  c.lineCap = "round";
  c.lineJoin = "round";
  // The pitch line is at 84% of the artwork. Leave the lower margin for keys.
  c.translate(0, 60);
  const fresh = s.t < oldTime || s.hold > 0 || t - last > 160;
  const alpha = fresh ? 1 : 1 - Math.exp(-(t - last) / 22);
  last = t;
  oldTime = s.t;
  if (fresh) {
    history = [];
    lead = 0;
  }
  net(1);
  net(-1);
  function pos(p, i) {
    const v = smooth[i] ?? (smooth[i] = { x: p.x, y: p.y });
    v.x += (p.x + p.vx * lead - v.x) * alpha;
    v.y += (p.y + p.vy * lead - v.y) * alpha;
    return { ...p, x: v.x, y: min(i === 2 ? 492 : 464, v.y) };
  }
  for (let i = 0; i < 2; i++) {
    let p = pos(s.p[i], i);
    oval(p.x, 512, 39 - (464 - p.y) * 0.09, 7, "#20481966");
    if (p.land > 0 || (abs(p.vx) > 160 && p.y >= 464)) {
      c.save();
      c.globalAlpha = 0.55;
      for (let n = 0; n < 5; n++) {
        const f = (s.t * 3 + n * 0.2) % 1;
        oval(
          p.x - Math.sign(p.vx || 1) * (18 + 48 * f),
          510 - 13 * sin(f * PI),
          6 * (1 - f),
          4 * (1 - f),
          white,
        );
      }
      c.restore();
    }
    p.stride = (p.stride || 0) + (p.vx * lead) / 17;
    p.spin = max(0, p.spin - lead);
    athlete(p, i, s.t + lead);
  }
  const b = pos(s.b, 2);
  if (b.hit != null && s.t - b.hit < 0.32) {
    const k = sine(min(1, (s.t - b.hit) / 0.32));
    c.save();
    c.globalAlpha = 1 - k;
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4,
        len = (35 + 65 * k) * (i % 2 ? 0.7 : 1);
      oval(
        b.x + cos(angle) * len,
        b.y + sin(angle) * len,
        4,
        3,
        i % 2 ? white : yellow,
      );
    }
    c.restore();
  }
  oval(b.x, 512, 10 + b.y * 0.025, 4, "#28491a66");
  if (hypot(b.vx, b.vy) > 400) {
    history.push({ x: b.x, y: b.y, t });
  }
  history = history.filter((p) => t - p.t < 114);
  for (let j = 1; j < history.length; j++) {
    let a = history[j - 1],
      d = history[j];
    line(
      [
        [a.x, a.y],
        [d.x, d.y],
      ],
      "#ffffffe0",
      1 + (10 * j) / history.length,
    );
  }
  if (b.hit != null && s.t - b.hit < 0.16) {
    let r = 23 + 120 * (s.t - b.hit);
    for (let j = 0; j < 10; j++) {
      let a = (j * PI) / 5;
      line(
        [
          [b.x + r * cos(a), b.y + r * sin(a)],
          [b.x + (r + 9) * cos(a), b.y + (r + 9) * sin(a)],
        ],
        yellow,
        3,
      );
    }
  }
  football(b.x, b.y, (b.angle || 0) + (lead * b.vx) / 20);
  // Compact, high contrast scorebug shared by desktop and touch.
  c.save();
  c.translate(500, 32);
  rect(-150, -30, 300, 61, 29, "#392071", 5);
  rect(-143, -23, 88, 47, 21, "#f93d4b");
  rect(55, -23, 88, 47, 21, "#00bcb8");
  text(s.score[0], -98, 2, 44, white, 3);
  text(s.score[1], 98, 2, 44, white, 3);
  const sec = Math.ceil(s.left);
  text(
    s.extra
      ? "OT"
      : Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"),
    0,
    2,
    36,
    yellow,
  );
  text("STICK KICK", 0, -52, 43, white, 8);
  c.restore();
}
