/* Lightweight spring-physics blueprint for the hero.
   No dependencies, no WebGL, no perpetual animation loop. */
(() => {
  const canvas = document.getElementById("hero-physics");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const field = { width: 0, height: 0, dpr: 1, points: [], pointer: null, frame: 0, visible: true };
  const spacing = 27;
  const spring = 0.075;
  const damping = 0.82;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    field.width = rect.width;
    field.height = rect.height;
    field.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(rect.width * field.dpr);
    canvas.height = Math.round(rect.height * field.dpr);
    ctx.setTransform(field.dpr, 0, 0, field.dpr, 0, 0);
    const cols = Math.ceil(rect.width / spacing) + 1;
    const rows = Math.ceil(rect.height / spacing) + 1;
    field.points = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = x * spacing + (rect.width - (cols - 1) * spacing) / 2;
        const py = y * spacing + (rect.height - (rows - 1) * spacing) / 2;
        field.points.push({ x: px, y: py, ox: px, oy: py, vx: 0, vy: 0, col: x, row: y });
      }
    }
    draw();
  }

  function draw() {
    const w = field.width, h = field.height;
    ctx.fillStyle = "#292D27";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = "rgba(233,229,218,.075)";
    for (let x = 0; x <= w; x += spacing * 4) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += spacing * 4) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const map = new Map(field.points.map(p => [p.col + ":" + p.row, p]));
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = "rgba(198,93,58,.23)";
    field.points.forEach(p => {
      const right = map.get((p.col + 1) + ":" + p.row);
      const down = map.get(p.col + ":" + (p.row + 1));
      if (right) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(right.x, right.y); ctx.stroke(); }
      if (down) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(down.x, down.y); ctx.stroke(); }
    });

    field.points.forEach(p => {
      const moved = Math.hypot(p.x - p.ox, p.y - p.oy) > 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, moved ? 2.1 : 1.35, 0, Math.PI * 2);
      ctx.fillStyle = moved ? "#E07A58" : "rgba(233,229,218,.56)";
      ctx.fill();
    });
    ctx.strokeStyle = "rgba(139,146,127,.42)";
    ctx.lineWidth = 1;
    ctx.strokeRect(10.5, 10.5, w - 21, h - 21);
  }

  function animate() {
    field.frame = 0;
    if (!field.visible) return;
    let moving = false;
    const pointer = field.pointer;
    for (const p of field.points) {
      let tx = p.ox, ty = p.oy;
      if (pointer && !reduced) {
        const dx = p.ox - pointer.x, dy = p.oy - pointer.y;
        const dist = Math.hypot(dx, dy);
        const radius = 105;
        if (dist < radius && dist > 0.01) {
          const force = (1 - dist / radius) * 22;
          tx += dx / dist * force;
          ty += dy / dist * force;
        }
      }
      p.vx = (p.vx + (tx - p.x) * spring) * damping;
      p.vy = (p.vy + (ty - p.y) * spring) * damping;
      p.x += p.vx;
      p.y += p.vy;
      if (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(tx - p.x) + Math.abs(ty - p.y) > 0.12) moving = true;
    }
    draw();
    if (moving) field.frame = requestAnimationFrame(animate);
  }

  function move(event) {
    if (reduced || !field.visible) return;
    const rect = canvas.getBoundingClientRect();
    field.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (!field.frame) field.frame = requestAnimationFrame(animate);
  }
  function leave() {
    field.pointer = null;
    if (!reduced && field.visible && !field.frame) field.frame = requestAnimationFrame(animate);
  }

  canvas.addEventListener("pointermove", move, { passive: true });
  canvas.addEventListener("pointerleave", leave, { passive: true });
  canvas.addEventListener("pointerdown", move, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize", resize, { passive: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      field.visible = entries[0].isIntersecting;
      if (field.visible) draw();
      else if (field.frame) { cancelAnimationFrame(field.frame); field.frame = 0; }
    }).observe(canvas);
  }
  resize();
})();