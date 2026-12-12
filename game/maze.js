// Maze carving and pathfinding for Lantern Deep.
// A maze is a grid of cells; each cell knows its four walls. The recursive
// backtracker carves a perfect maze, then a few extra walls are knocked down
// to make loops — loops are where sentry chases get interesting.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function carveMaze(cols, rows, rng, loopChance = 0.09) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur[d.wall] = false;
    next[d.opp] = false;
    next.seen = true;
    stack.push(next);
  }
  // Knock down a few walls for loops (never the outer border).
  for (const c of cells) {
    if (rng() < loopChance && c.x < cols - 1 && c.e) { c.e = false; at(c.x + 1, c.y).w = false; }
    if (rng() < loopChance && c.y < rows - 1 && c.s) { c.s = false; at(c.x, c.y + 1).n = false; }
  }
  return { cols, rows, cells, at };
}

// Breadth-first shortest path between two cells; returns list of cells.
export function findPath(maze, from, to) {
  const key = (c) => c.y * maze.cols + c.x;
  const prev = new Map([[key(from), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const d of DIRS) {
      if (cur[d.wall]) continue;
      const next = maze.at(cur.x + d.dx, cur.y + d.dy);
      if (next && !prev.has(key(next))) { prev.set(key(next), cur); queue.push(next); }
    }
  }
  if (!prev.has(key(to))) return [];
  const path = [];
  for (let c = to; c; c = prev.get(key(c))) path.push(c);
  return path.reverse();
}

// The cell farthest (by corridor distance) from a start cell — where the
// exit portal belongs, so a run always crosses the whole maze.
export function farthestCell(maze, from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  let best = from;
  while (queue.length) {
    const cur = queue.shift();
    if (dist.get(cur) > dist.get(best)) best = cur;
    for (const d of DIRS) {
      if (cur[d.wall]) continue;
      const next = maze.at(cur.x + d.dx, cur.y + d.dy);
      if (next && !dist.has(next)) { dist.set(next, dist.get(cur) + 1); queue.push(next); }
    }
  }
  return { cell: best, distance: dist.get(best), dist };
}

// Scatter n treasures on dead ends / far cells, away from start and exit.
export function scatterTreasures(maze, rng, n, avoid) {
  const deadEnds = maze.cells.filter((c) =>
    [c.n, c.e, c.s, c.w].filter(Boolean).length === 3 && !avoid.has(c));
  const pool = deadEnds.length >= n ? deadEnds : maze.cells.filter((c) => !avoid.has(c));
  const picked = [];
  while (picked.length < n && pool.length) {
    const i = Math.floor(rng() * pool.length);
    picked.push(pool.splice(i, 1)[0]);
  }
  return picked;
}
