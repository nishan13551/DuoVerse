import Matter from "matter-js";
// Matter uses displacement per 60 Hz frame. Keep simulation bodies off the wire.
const bodies = new WeakMap();
export function integrate(b, dt, gravity, drag, curve = 0) {
  let body = bodies.get(b);
  if (!body) {
    body = Matter.Bodies.circle(b.x, b.y, gravity ? 20 : 13, {
      frictionAir: drag,
    });
    bodies.set(b, body);
  }
  const { Body } = Matter;
  Body.setPosition(body, b);
  Body.setVelocity(body, { x: b.vx / 60, y: b.vy / 60 });
  body.force.y = (gravity * body.mass) / 1e6;
  body.force.x = (-curve * b.vy * body.mass) / 1e6;
  body.force.y += (curve * b.vx * body.mass) / 1e6;
  Body.update(body, dt * 1000);
  Body.updateVelocities(body);
  b.x = body.position.x;
  b.y = body.position.y;
  b.vx = body.velocity.x * 60;
  b.vy = body.velocity.y * 60;
}
