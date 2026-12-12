// Canvas rendering for Lantern Deep: stone corridors lit by the lantern,
// fog beyond its radius, a glowing exit portal, and the filling minimap.

const WALL = '#3d4678', WALL_TOP = '#5a66a8', FLOOR = '#1a1f3d', FLOOR_ALT = '#20264a';

export function drawMaze(ctx, view, state) {
  const { maze, cell, ox, oy } = view;
  ctx.fillStyle = '#0d1126';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  for (const c of maze.cells) {
    const px = ox + c.x * cell, py = oy + c.y * cell;
    ctx.fillStyle = (c.x + c.y) % 2 ? FLOOR : FLOOR_ALT;
    ctx.fillRect(px, py, cell, cell);
    // faint flagstone cracks, deterministic per cell
    ctx.strokeStyle = 'rgba(120,135,200,0.10)';
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.2, py + cell * ((c.x * 7 + c.y * 3) % 10) / 12);
    ctx.lineTo(px + cell * 0.8, py + cell * ((c.x * 3 + c.y * 11) % 10) / 12);
    ctx.stroke();
  }

  drawPortal(ctx, view, state);
  for (const gem of state.gems) if (!gem.taken) drawGem(ctx, view, gem.cell, state.t);
  if (!state.key.taken) drawKey(ctx, view, state.key.cell, state.t);
  for (const s of state.sentries) drawSentry(ctx, view, s, state.t);

  // walls last, as chunky stone with a lit top edge
  ctx.lineCap = 'round';
  for (const c of maze.cells) {
    const px = ox + c.x * cell, py = oy + c.y * cell;
    const segs = [];
    if (c.n) segs.push([px, py, px + cell, py]);
    if (c.w) segs.push([px, py, px, py + cell]);
    if (c.y === maze.rows - 1 && c.s) segs.push([px, py + cell, px + cell, py + cell]);
    if (c.x === maze.cols - 1 && c.e) segs.push([px + cell, py, px + cell, py + cell]);
    for (const [x1, y1, x2, y2] of segs) {
      ctx.strokeStyle = WALL; ctx.lineWidth = Math.max(5, cell * 0.16);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = WALL_TOP; ctx.lineWidth = Math.max(2, cell * 0.05);
      ctx.beginPath(); ctx.moveTo(x1, y1 - 2); ctx.lineTo(x2, y2 - 2); ctx.stroke();
    }
  }

  drawPlayer(ctx, view, state);
  drawFog(ctx, view, state);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,70,60,${state.flash * 0.35})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
}

function centre(view, cellObj) {
  return [view.ox + (cellObj.x + 0.5) * view.cell, view.oy + (cellObj.y + 0.5) * view.cell];
}

function drawPortal(ctx, view, state) {
  const [cx, cy] = centre(view, state.exit);
  const r = view.cell * 0.36, pulse = 1 + Math.sin(state.t * 3) * 0.08;
  const open = state.gems.every((g) => g.taken) && state.key.taken;
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.7);
  grad.addColorStop(0, open ? 'rgba(255,230,140,0.95)' : 'rgba(150,160,220,0.55)');
  grad.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.7, 0, 7); ctx.fill();
  ctx.strokeStyle = open ? '#ffd24d' : '#8b96c9'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r * pulse, 0, 7); ctx.stroke();
  ctx.strokeStyle = open ? '#fff3c4' : '#aab3dd'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.62 * pulse, state.t, state.t + 4.4); ctx.stroke();
  ctx.fillStyle = open ? '#5a3d00' : '#232a4d';
  ctx.font = `bold ${Math.round(view.cell * 0.34)}px Georgia`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(open ? 'EXIT' : '🔒', cx, cy);
}

function drawGem(ctx, view, cellObj, t) {
  const [cx, cy] = centre(view, cellObj);
  const r = view.cell * 0.22, bob = Math.sin(t * 2.6 + cellObj.x) * 2;
  ctx.save(); ctx.translate(cx, cy + bob);
  ctx.fillStyle = '#37e0c8'; ctx.strokeStyle = '#b8fff4'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, -r * 0.2); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, -r * 0.2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.35, r * 0.18, 0, 7); ctx.fill();
  ctx.restore();
}

function drawKey(ctx, view, cellObj, t) {
  const [cx, cy] = centre(view, cellObj);
  ctx.font = `${Math.round(view.cell * 0.62)}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🗝️', cx, cy + Math.sin(t * 2.2) * 2);
}

function drawSentry(ctx, view, s, t) {
  const cx = view.ox + (s.x + 0.5) * view.cell, cy = view.oy + (s.y + 0.5) * view.cell;
  const r = view.cell * 0.34;
  ctx.fillStyle = '#4a4f6e'; ctx.strokeStyle = '#20243f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff5348';
  const look = Math.sin(t * 1.7 + s.phase) * r * 0.3;
  ctx.beginPath(); ctx.arc(cx - r * 0.35 + look, cy - r * 0.1, r * 0.16, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.35 + look, cy - r * 0.1, r * 0.16, 0, 7); ctx.fill();
  ctx.strokeStyle = '#20243f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - r * 0.4, cy + r * 0.45); ctx.lineTo(cx + r * 0.4, cy + r * 0.45); ctx.stroke();
}

function drawPlayer(ctx, view, state) {
  const p = state.player;
  const cx = view.ox + (p.x + 0.5) * view.cell, cy = view.oy + (p.y + 0.5) * view.cell;
  const r = view.cell * 0.3;
  // lantern glow
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, view.cell * state.lantern);
  glow.addColorStop(0, 'rgba(255,205,110,0.34)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, view.cell * state.lantern, 0, 7); ctx.fill();
  // cloak
  ctx.fillStyle = '#c94f2e'; ctx.strokeStyle = '#6e2410'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.18, r * 0.52, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2415';
  ctx.beginPath(); ctx.arc(cx - r * 0.2, cy - r * 0.22, r * 0.09, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.2, cy - r * 0.22, r * 0.09, 0, 7); ctx.fill();
  // lantern in hand
  const lx = cx + r * 1.05, ly = cy + r * 0.35 + Math.sin(state.t * 5) * 1.5;
  ctx.fillStyle = '#ffd98a'; ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 1.6;
  ctx.fillRect(lx - 5, ly - 7, 10, 14); ctx.strokeRect(lx - 5, ly - 7, 10, 14);
}

function drawFog(ctx, view, state) {
  if (!state.fog) return;
  const p = state.player;
  const cx = view.ox + (p.x + 0.5) * view.cell, cy = view.oy + (p.y + 0.5) * view.cell;
  const inner = view.cell * (state.lantern - 0.6), outer = view.cell * (state.lantern + 1.6);
  const grad = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
  grad.addColorStop(0, 'rgba(5,7,18,0)');
  grad.addColorStop(1, 'rgba(5,7,18,0.52)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

// The minimap: only explored cells are drawn, so it visibly fills as you go.
export function drawMinimap(ctx, state) {
  const { maze, explored } = state;
  const size = ctx.canvas.width;
  const cell = size / Math.max(maze.cols, maze.rows);
  ctx.fillStyle = '#0a0d1f';
  ctx.fillRect(0, 0, size, size);
  for (const c of maze.cells) {
    if (!explored.has(c)) continue;
    const px = c.x * cell, py = c.y * cell;
    ctx.fillStyle = '#2a3160';
    ctx.fillRect(px, py, cell, cell);
    ctx.strokeStyle = '#7c88c4'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (c.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (c.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
  }
  const dot = (cellObj, colour, r) => {
    if (!explored.has(cellObj)) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc((cellObj.x + 0.5) * cell, (cellObj.y + 0.5) * cell, r, 0, 7);
    ctx.fill();
  };
  dot(state.exit, '#ffd24d', cell * 0.42);
  for (const g of state.gems) if (!g.taken) dot(g.cell, '#37e0c8', cell * 0.3);
  if (!state.key.taken) dot(state.key.cell, '#ffb84d', cell * 0.32);
  const p = state.player;
  ctx.fillStyle = '#ff7a4d';
  ctx.beginPath();
  ctx.arc((p.x + 0.5) * cell, (p.y + 0.5) * cell, cell * 0.4, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
}
