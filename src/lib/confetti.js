const COLORS = ['#2f8fe0', '#e23b3b', '#ffd23f', '#ffffff', '#ff8fb3', '#5fd08a'];

/** One burst of confetti from a point on the canvas. Returns a stop function. */
export function burstConfetti(canvas, { x, y, count = 240 }) {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  const power = Math.min(1.25, Math.max(0.8, height / 850));
  const bits = Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const speed = (4 + Math.random() * 15) * power;
    return {
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 7 * power,
      w: 6 + Math.random() * 7, h: 4 + Math.random() * 6, round: i % 4 === 0, color: COLORS[i % COLORS.length],
      turn: Math.random() * 6.3, spin: (Math.random() - 0.5) * 0.32, sway: Math.random() * 6.3,
    };
  });
  let frame = 0;
  let last = performance.now();
  const draw = (now) => {
    // Steps of 1/60 s, so it falls equally fast on every screen.
    const dt = Math.min(3, (now - last) / 16.7);
    last = now;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    let alive = false;
    for (const b of bits) {
      b.vx *= 0.975 ** dt;
      b.vy = b.vy * 0.975 ** dt + 0.24 * dt;
      b.sway += 0.08 * dt;
      b.x += (b.vx + Math.sin(b.sway) * 0.7) * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      if (b.y > height + 20) continue;
      alive = true;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.turn);
      ctx.scale(1, Math.cos(b.sway * 1.7)); // tumbling
      ctx.fillStyle = b.color;
      if (b.round) { ctx.beginPath(); ctx.arc(0, 0, b.h * 0.7, 0, 6.3); ctx.fill(); } else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    if (alive) frame = requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, width, height);
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
