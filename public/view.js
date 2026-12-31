import { football, target, flatArena } from "./football.js";
import { drawPitch, pitch } from "./pitch.js";
import * as T from "three";
let renderer;
const canvas = document.createElement("canvas");
document.querySelector("#stage").append(canvas);
const cam = new T.OrthographicCamera(-570, 570, 330, -330, 1, 3000);
const scene = new T.Scene(),
  field = new T.Group(),
  actors = new T.Group();
const hemi = new T.HemisphereLight(0xfffaff, 0x677497, 1.85),
  sun = new T.DirectionalLight(0xfff1ca, 2.1);
sun.position.set(-400, 650, 300);
scene.add(hemi, sun, field, actors);
const colors = [0xff443e, 0x02c6c3],
  white = 0xfff8e7,
  ink = 0x221c43;
let mode = -1,
  last = 0,
  players = [],
  ball,
  marks = [],
  aim,
  ring,
  pickup,
  goal,
  charge,
  active;
const geo = [
  new T.BoxGeometry(),
  new T.SphereGeometry(0.5, 16, 12),
  new T.CylinderGeometry(0.5, 0.5, 1, 24),
];
const reticle = new T.MeshBasicMaterial({
  color: 0xffdf26,
  depthTest: false,
  transparent: true,
});
const targetPaint = new T.MeshBasicMaterial({
  color: 0xff7f28,
  depthTest: false,
  transparent: true,
  opacity: 0.88,
});
const paints = new Map();
function mesh(parent, k, color, x, y, z, w, h, d) {
  if (!paints.has(color))
    paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.72 }));
  const o = new T.Mesh(geo[k], paints.get(color));
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  parent.add(o);
  return o;
}
const box = (...a) => mesh(a[0], 0, ...a.slice(1)),
  orb = (...a) => mesh(a[0], 1, ...a.slice(1));
function circle(parent, color, x, y, z, r) {
  let o = new T.Mesh(
    new T.RingGeometry(0.95, 1, 64),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  );
  o.rotation.x = -Math.PI / 2;
  o.position.set(x, y, z);
  o.scale.setScalar(r);
  parent.add(o);
  return o;
}
// One tiled surface for each arena. Reuse the material across rematches.
function surface(battle) {
  const sheet = document.createElement("canvas");
  sheet.width = 1024;
  sheet.height = 576;
  const ctx = sheet.getContext("2d");
  let seed = 39;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const fill = ctx.createLinearGradient(0, 0, 0, 576);
  fill.addColorStop(0, battle ? "#322458" : "#489d35");
  fill.addColorStop(0.65, battle ? "#6257ab" : "#79c43c");
  fill.addColorStop(1, battle ? "#412f7e" : "#55a62b");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 1024, 576);
  if (battle) {
    ctx.fillStyle = "#80ffff22";
    for (let x = 0; x < 1024; x += 64) ctx.fillRect(x, 0, 2, 576);
    for (let y = 0; y < 576; y += 64) ctx.fillRect(0, y, 1024, 2);
    for (let j of [1, -1]) {
      ctx.save();
      ctx.translate(j === 1 ? 0 : 1024, 288);
      ctx.scale(j, 1);
      ctx.strokeStyle = j === 1 ? "#ff718e90" : "#2dfde390";
      ctx.lineWidth = 8;
      for (let x = 32; x <= 98; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, -50);
        ctx.lineTo(x + 22, 0);
        ctx.lineTo(x, 50);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else {
    ctx.fillStyle = "#17401723";
    for (let i = 0; i < 14; i += 2)
      ctx.fillRect((i * 1024) / 14, 0, 1024 / 14, 576);
    for (let i = 0; i < 92000; i++) {
      ctx.fillStyle = i % 2 ? "#24491829" : "#ecff9628";
      ctx.fillRect(rand() * 1024, rand() * 576, 1, 1 + rand() * 3);
    }
  }
  const tex = new T.CanvasTexture(sheet);
  tex.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map: tex });
}
const surfaces = [surface(false), surface(true)],
  plane = new T.PlaneGeometry(1000, 560);
function stadium(m) {
  field.traverse((o) => {
    if (o.geometry?.type === "RingGeometry") {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  field.clear();
  actors.clear();
  mode = m;
  players = [];
  marks = [];
  const pen = m === 1 || m === 4,
    battle = m >= 7;
  scene.background = new T.Color(battle ? 0x33276e : 0x63d6fb);
  cam.zoom = pen ? 1.33 : 1;
  cam.updateProjectionMatrix();
  cam.position.set(500, pen ? 470 : 850, pen ? 1100 : 775);
  cam.lookAt(500, 0, 280);
  {
    let turf = new T.Mesh(plane, surfaces[Number(battle)]);
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(500, 0, 280);
    field.add(turf);
    for (let z of [0, 560]) {
      box(field, white, 500, 1, z, 1000, 2, 4);
      box(field, ink, 500, 5, z ? 580 : -20, 1120, 26, 22);
      for (let j = 0; j < 14; j++)
        box(field, colors[j % 2], 40 + j * 71, 7, z ? 578 : -18, 62, 28, 24);
    }
    for (let x of [0, 1000]) {
      box(field, white, x, 1, 280, 4, 2, 560);
      if (!battle && !pen) {
        let k = x ? -1 : 1;
        box(field, white, x + k * 130, 1, 280, 4, 2, 290);
        for (let z of [135, 425])
          box(field, white, x + k * 65, 1, z, 130, 2, 4);
        for (let z of [180, 380]) box(field, white, x, 24, z, 9, 48, 9);
        box(field, white, x, 48, 280, 7, 7, 207);
        for (let j = 0; j < 5; j++)
          box(field, white, x - k * 28, j * 10, 280, 3, 2, 200);
        for (let j = 0; j <= 10; j++)
          box(field, white, x - k * 28, 20, 180 + j * 20, 2, 40, 2);
      }
    }
    if (pen) {
      for (let x of [305, 695]) box(field, white, x, 33, 90, 8, 66, 8);
      box(field, white, 500, 66, 90, 400, 8, 8);
      for (let j = 0; j <= 20; j++)
        box(field, white, 305 + j * 19.5, 31, 53, 1, 62, 1);
      for (let j = 0; j < 6; j++) box(field, white, 500, j * 11, 53, 390, 1, 1);
    } else {
      box(field, white, 500, 1, 280, 4, 2, 560);
      circle(field, white, 500, 2, 280, 91);
    }
    if (m === 10)
      for (let x of [42, 958])
        box(field, colors[+(x > 500)], x, 1, 280, 83, 2, 150);
    for (let i = 0; i < 24; i++) {
      let x = -25 + i * 46;
      box(field, battle ? 0x422763 : 0xe1b67b, x, 9, -68, 45, 35, 57);
      for (let j = 0; j < 3; j++)
        orb(
          field,
          [white, ...colors, 0xffbf27][(i + j) % 4],
          x + j * 12 - 14,
          34,
          -62,
          12,
          21,
          12,
        );
    }
    for (let x of [-10, 1010]) {
      box(field, 0x965329, x, 64, -55, 13, 132, 14);
      for (let j = 0; j < 7; j++) {
        let a = (j * 6.28) / 7;
        orb(
          field,
          0x168f73,
          x + 36 * Math.cos(a),
          128,
          -55 + 36 * Math.sin(a),
          100,
          19,
          31,
        ).rotation.y = -a;
      }
    }
  }
  ring = circle(field, 0xffdf42, 500, 3, 280, 109);
  ring.visible = m === 9 || m === 12;
  goal = orb(field, 0xffbd00, 500, 28, 86, 85, 52, 8);
  goal.visible = m === 4;
  pickup = box(field, 0xffce23, 500, 21, 100, 29, 29, 29);
  pickup.visible = m === 3;
  active = circle(field, 0xffdf44, 0, 3, 0, 30);
  active.visible = true;
  ball = orb(actors, white, 500, 14, 280, 28, 28, 28);
  for (let j = 0; j < 6; j++) {
    const a = j * 1.047;
    orb(ball, ink, 0.43 * Math.cos(a), 0.43 * Math.sin(a), 0, 0.28, 0.28, 0.29);
  }
  orb(ball, ink, 0, 0, 0.44, 0.32, 0.32, 0.2);
  ball.visible = !battle;
  aim = orb(actors, 0xffdd28, 0, 9, 0, 15, 15, 15);
  if (pen) {
    aim.material = reticle;
    aim.renderOrder = 5;
    if (m === 4) {
      goal.material = targetPaint;
      goal.renderOrder = 4;
    }
  }
  charge = box(actors, 0xffcc19, 0, 0, 0, 1, 5, 6);
}
function avatar(i) {
  const g = new T.Group(),
    c = colors[i % 2],
    k = 0xe4965c;
  actors.add(g);
  const limbs = [];
  box(g, c, 0, 36, 0, 28, 29, 18);
  orb(g, k, 0, 63, 0, 41, 41, 40);
  orb(g, ink, 0, 75, -1, 44, 24, 44);
  for (let j = 0; j < 6; j++)
    orb(
      g,
      ink,
      Math.sin(j * 1.047) * 15,
      80 + 3 * Math.sin(3 * j),
      Math.cos(j * 1.047) * 14,
      17,
      15,
      16,
    );
  orb(g, c, 0, 70, 0, 44, 8, 44);
  box(g, white, 0, 29, 0, 29, 4, 19);
  box(g, ink, 0, 21, 0, 27, 10, 17);
  box(g, white, 0, 39, -10, 6, 12, 1);
  for (let j of [-1, 1]) {
    orb(g, ink, j * 7, 62, 19, 5, 7, 4);
    for (let arm of [0, 1]) {
      let l = new T.Group();
      g.add(l);
      l.position.set(j * (arm ? 17 : 8), arm ? 47 : 25, 0);
      box(l, arm ? k : ink, 0, -10, 0, 8, 20, 8);
      orb(l, arm ? k : c, 0, -21, arm ? 0 : 4, 12, 10, arm ? 12 : 20);
      limbs.push(l);
    }
  }
  if (mode >= 7 && mode !== 11) box(g, 0xffb82d, 12, 34, 23, 12, 13, 40);
  const flag = box(g, colors[1 - (i % 2)], 0, 100, 0, 26, 19, 6);
  const shadow = orb(actors, 0x28465b, 0, 1, 0, 44, 2, 28);
  const hp = box(actors, c, 0, 0, 0, 30, 5, 5);
  return { g, limbs, shadow, flag, hp };
}
export function aimAt(e) {
  if (e.target === pitch) {
    if (!flatMode) return target(e);
    const r = pitch.getBoundingClientRect();
    return [
      ((e.clientX - r.x) / r.width) * 1100 - 50,
      ((e.clientY - r.y) / r.height) * 640 - 40,
    ];
  }
  const b = canvas.getBoundingClientRect(),
    ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2,
    ),
    cam,
  );
  let p = ray.ray.intersectPlane(
    new T.Plane(new T.Vector3(0, 1, 0), 0),
    new T.Vector3(),
  );
  return p ? [p.x, p.z] : null;
}
let activeMode = -1,
  flatMode = false,
  unsupported = false;
export function render(s, t, seat, lead) {
  const retro = s.m === 2;
  if (activeMode !== s.m) {
    activeMode = s.m;
    const needsGL = ![0, 2, 6].includes(s.m);
    if (needsGL && !renderer && !unsupported) {
      try {
        const context = canvas.getContext("webgl2", { antialias: true });
        if (context) renderer = new T.WebGLRenderer({ canvas, context });
        else unsupported = true;
      } catch {
        unsupported = true;
      }
    }
    const grass = [0, 6].includes(s.m) || (unsupported && [3, 5].includes(s.m));
    flatMode = needsGL && unsupported && !grass;
    canvas.hidden = retro || grass || flatMode;
    pitch.hidden = !canvas.hidden;
    const play = document.getElementById("play");
    play.classList.toggle("classic", grass);
    play.classList.toggle("retro", retro);
  }
  if (s.hold > 0 || s.winner >= 0) lead = 0;
  if (retro) return drawPitch(s, t, seat, lead);
  if (flatMode) return flatArena(s, t, seat);
  if (canvas.hidden) return football(s, t, seat, lead);
  if (mode !== s.m) stadium(s.m);
  const width = Math.round(
    canvas.clientWidth * Math.min(devicePixelRatio, 1.6),
  );
  if (width && canvas.width !== width)
    renderer.setSize(width, Math.round(width / 1.73), false);
  const pen = mode === 1 || mode === 4;
  const delta = Math.min(0.05, (t - last) / 1000),
    alpha = 1 - Math.exp(-delta * 36);
  last = t;
  s.p.forEach((p, i) => {
    const { g, limbs, shadow, flag, hp } =
      players[i] ?? (players[i] = avatar(i));
    const offset = pen && i === s.turn % 2 ? -53 : 0;
    const v = new T.Vector3(p.x + offset, 1, p.y);
    g.position.lerp(v, g.position.distanceTo(v) > 85 || s.hold > 0 ? 1 : alpha);
    g.rotation.y = pen ? (i === s.turn % 2 ? Math.PI : 0) : Math.PI / 2 - p.aim;
    g.scale.setScalar(p.power ? 1.15 : 1);
    g.rotation.z = pen && i !== s.turn % 2 ? -p.vx / 650 : 0;
    if (p.walking) g.position.y += Math.abs(Math.sin(t * 0.017 + i)) * 2;

    shadow.position.set(p.x + offset, 2, p.y);
    limbs.forEach(
      (l, j) =>
        (l.rotation.x =
          p.spin && j === 0
            ? -1.8
            : p.walking
              ? Math.sin(t * 0.017 + i) * 0.8 * (j === 0 || j === 3 ? 1 : -1)
              : 0.09),
    );
    if (pen && s.flight && i === s.turn % 2) limbs[0].rotation.x = -1;
    flag.visible = p.flag;
    hp.visible = mode >= 7 && ![8, 11, 12].includes(mode);
    hp.position.set(p.x, 100, p.y);
    hp.scale.x = p.hp * 13;
    if (i === s.control[seat]) {
      active.position.set(p.x + offset, 4, p.y);
      charge.visible = p.charge > 0;
      charge.scale.x = p.charge * 80;
      charge.position.set(p.x + offset, 111, p.y);
      aim.visible = true;
      aim.position.set(
        pen ? (s.aim ?? 500) : p.x + Math.cos(p.aim) * 54,
        pen ? 34 : 8,
        pen ? 90 : p.y + Math.sin(p.aim) * 54,
      );
      if (pen && seat !== s.turn % 2) aim.visible = false;
    }
  });
  let b = s.b;
  // Bounded display prediction. Only the server decides collisions.
  const bx = T.MathUtils.clamp(b.x + b.vx * lead, 0, 1000),
    by = T.MathUtils.clamp(b.y + b.vy * lead, 0, 560);
  const dest = new T.Vector3(bx, 14, by);
  ball.position.lerp(dest, ball.position.distanceTo(dest) > 70 ? 1 : alpha);
  ball.rotation.z -= (b.vx * delta) / 14;
  ball.rotation.x += (b.vy * delta) / 14;
  goal.position.x = s.target || 500;
  pickup.position.z = s.star.y;
  pickup.rotation.y = t * 0.003;
  if (mode === 12) ring.scale.setScalar(s.radius);
  for (let o of marks) o.visible = false;
  s.shots.forEach((h, i) => {
    let o =
      marks[i] ??
      (marks[i] = orb(actors, h.i < 0 ? 0xff6335 : 0xffda27, 0, 0, 0, 1, 1, 1));
    o.visible = true;
    o.position.set(h.x + lead * h.vx, h.i < 0 ? 4 : 24, h.y + lead * h.vy);
    if (h.i < 0) o.scale.set(125, 8 + 22 * h.life, 125);
    else o.scale.setScalar(17);
  });
  renderer.render(scene, cam);
}
