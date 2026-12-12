// Lantern Deep — game state, input, sentries, scoring and the level loop.
import { carveMaze, mulberry32, findPath, farthestCell, scatterTreasures, DIRS } from './maze.js';
import { drawMaze, drawMinimap } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const mini = document.getElementById('minimap').getContext('2d');
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

const DIFFS = [
  { sentries: 0, lantern: 5.2, fog: false, sentrySpeed: 0 },
  { sentries: 2, lantern: 5.0, fog: true, sentrySpeed: 1.5 },
  { sentries: 4, lantern: 4.2, fog: true, sentrySpeed: 2.1 },
];

let state = null;
let soundOn = true;
let audio = null;

function beep(freq, dur = 0.12, type = 'sine', gain = 0.06) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const jingle = (notes) => notes.forEach((n, i) => setTimeout(() => beep(n, 0.16), i * 110));

function newLevel(level, difficulty, carryScore = 0) {
  const cols = Math.min(15 + level * 2, 29);
  const rows = Math.min(11 + level * 2, 21);
  const seed = (Date.now() % 100000) * 31 + level * 7919;
  const rng = mulberry32(params.has('seed') ? Number(params.get('seed')) + level : seed);
  const maze = carveMaze(cols, rows, rng);
  const start = maze.at(0, rows - 1);
  const { cell: exit } = farthestCell(maze, start);
  const avoid = new Set([start, exit]);
  const treasures = scatterTreasures(maze, rng, 4, avoid);
  const diff = DIFFS[difficulty];
  const sentryCells = scatterTreasures(maze, rng, diff.sentries + Math.min(level - 1, 3), avoid);
  state = {
    level, difficulty, maze, exit, start,
    gems: treasures.slice(0, 3).map((cell) => ({ cell, taken: false })),
    key: { cell: treasures[3], taken: false },
    player: { x: start.x, y: start.y, cell: start, path: [] },
    sentries: sentryCells.map((cell, i) => ({
      x: cell.x, y: cell.y, cell, path: [], phase: i * 1.7, cooldown: 0,
    })),
    explored: new Set(),
    time: 0, steps: 0, score: carryScore, t: 0, flash: 0,
    playing: false, paused: false, won: false,
    lantern: diff.lantern, fog: diff.fog, sentrySpeed: diff.sentrySpeed,
    keys: new Set(),
  };
  explore();
  updateHud();
  return state;
}

function explore() {
  const p = state.player.cell;
  const r = Math.ceil(state.lantern);
  for (let y = p.y - r; y <= p.y + r; y++) {
    for (let x = p.x - r; x <= p.x + r; x++) {
      const c = state.maze.at(x, y);
      if (c && Math.hypot(x - p.x, y - p.y) <= state.lantern) state.explored.add(c);
    }
  }
}

function view() {
  const cell = Math.floor(Math.min(canvas.width / state.maze.cols, canvas.height / state.maze.rows));
  return {
    maze: state.maze, cell,
    ox: Math.floor((canvas.width - cell * state.maze.cols) / 2),
    oy: Math.floor((canvas.height - cell * state.maze.rows) / 2),
  };
}

function fmtTime(s) {
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
}

function updateHud() {
  $('hLevel').textContent = state.level;
  $('hTime').textContent = fmtTime(state.time);
  $('hSteps').textContent = state.steps;
  $('hGems').textContent = `${state.gems.filter((g) => g.taken).length}/3`;
  $('hKey').textContent = state.key.taken ? 'key held ✓' : 'find the key';
  $('hScore').textContent = state.score;
}

function tryStep(dir) {
  const cur = state.player.cell;
  if (cur[dir.wall]) { beep(90, 0.06, 'square', 0.03); return false; }
  const next = state.maze.at(cur.x + dir.dx, cur.y + dir.dy);
  state.player.cell = next;
  state.player.x = next.x; state.player.y = next.y;
  state.steps++;
  explore();
  onEnterCell(next);
  return true;
}

function onEnterCell(cell) {
  for (const gem of state.gems) {
    if (!gem.taken && gem.cell === cell) {
      gem.taken = true; state.score += 150; jingle([880, 1318]);
    }
  }
  if (!state.key.taken && state.key.cell === cell) {
    state.key.taken = true; state.score += 250; jingle([659, 880, 1174]);
  }
  if (cell === state.exit) {
    if (state.gems.every((g) => g.taken) && state.key.taken) winLevel();
    else beep(196, 0.2, 'triangle', 0.07);
  }
  updateHud();
}

function winLevel() {
  state.won = true; state.playing = false;
  const par = farthestCell(state.maze, state.start).distance * 2.2;
  const bonus = Math.max(0, Math.round((par - state.time) * 10)) + Math.max(0, 400 - state.steps * 2);
  state.score += 500 + bonus;
  jingle([523, 659, 784, 1046, 1318]);
  showCard(`🏆 Level ${state.level} cleared!`,
    `Time <b>${fmtTime(state.time)}</b> · Steps <b>${state.steps}</b> · Bonus <b>+${500 + bonus}</b><br>` +
    `The next maze is bigger, and the sentries are hungrier.`,
    `▶ Delve to level ${state.level + 1}`,
    () => { newLevel(state.level + 1, state.difficulty, state.score); startRun(); });
  updateHud();
}

function showCard(title, html, button, onClick) {
  const card = $('card');
  card.innerHTML = `<h1>${title}</h1><p>${html}</p>`;
  const btn = document.createElement('button');
  btn.className = 'big'; btn.textContent = button;
  btn.onclick = () => { $('overlay').classList.add('hidden'); onClick(); };
  card.appendChild(btn);
  $('overlay').classList.remove('hidden');
}

function startRun() {
  state.playing = true; state.paused = false; state.won = false;
  $('overlay').classList.add('hidden');
}

function moveSentries(dt) {
  for (const s of state.sentries) {
    s.cooldown -= dt;
    if (!s.path.length) {
      // hunt: path toward the player, recomputed at each cell
      s.path = findPath(state.maze, s.cell, state.player.cell).slice(1);
    }
    const target = s.path[0];
    if (!target) continue;
    const speed = state.sentrySpeed * dt;
    const dx = target.x - s.x, dy = target.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= speed) {
      s.x = target.x; s.y = target.y; s.cell = target; s.path.shift();
      s.path = findPath(state.maze, s.cell, state.player.cell).slice(1);
    } else {
      s.x += (dx / dist) * speed;
      s.y += (dy / dist) * speed;
    }
    if (s.cell === state.player.cell && s.cooldown <= 0) {
      s.cooldown = 2.5;
      state.time += 10;
      state.flash = 1;
      beep(140, 0.3, 'sawtooth', 0.08);
      updateHud();
    }
  }
}

let last = performance.now();
let moveCooldown = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.t += dt;
  state.flash = Math.max(0, state.flash - dt * 2);
  if (state.playing && !state.paused) {
    state.time += dt;
    moveCooldown -= dt;
    const sprint = state.keys.has('shift') ? 0.09 : 0.16;
    if (moveCooldown <= 0) {
      let moved = false;
      for (const d of DIRS) {
        const names = [['arrowup', 'w'], ['arrowright', 'd'], ['arrowdown', 's'], ['arrowleft', 'a']];
        if (names[DIRS.indexOf(d)].some((k) => state.keys.has(k))) { moved = tryStep(d); break; }
      }
      if (!moved && state.player.path.length) {
        const next = state.player.path[0];
        const dir = DIRS.find((d) => state.player.cell.x + d.dx === next.x && state.player.cell.y + d.dy === next.y);
        if (dir && tryStep(dir)) state.player.path.shift(); else state.player.path = [];
        moved = true;
      }
      if (moved) moveCooldown = sprint;
    }
    moveSentries(dt);
    if (Math.floor(state.time * 10) !== Math.floor((state.time - dt) * 10)) updateHud();
  }
  drawMaze(ctx, view(), state);
  drawMinimap(mini, state);
  requestAnimationFrame(frame);
}

// ---- input ----
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  state.keys.add(k);
  if (k === 'r' && state.playing) { newLevel(state.level, state.difficulty, state.score); startRun(); }
  if (k === 'p' && state.playing) state.paused = !state.paused;
});
addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));

canvas.addEventListener('click', (e) => {
  if (!state.playing) return;
  const rect = canvas.getBoundingClientRect();
  const v = view();
  const gx = Math.floor(((e.clientX - rect.left) * (canvas.width / rect.width) - v.ox) / v.cell);
  const gy = Math.floor(((e.clientY - rect.top) * (canvas.height / rect.height) - v.oy) / v.cell);
  const target = state.maze.at(gx, gy);
  if (target) state.player.path = findPath(state.maze, state.player.cell, target).slice(1);
});

$('btnPlay').onclick = () => startRun();
$('btnStart').onclick = () => { newLevel(1, Number($('selDiff').value)); startRun(); };
$('btnRestart').onclick = () => { newLevel(state.level, state.difficulty, state.score); startRun(); };
$('btnSound').onclick = () => { soundOn = !soundOn; $('btnSound').textContent = soundOn ? '🔊' : '🔇'; };
$('selDiff').onchange = () => newLevel(1, Number($('selDiff').value));

// ---- boot (demo params stage screenshot states: real renders, mid-run) ----
const demo = params.get('demo');
newLevel(Number(params.get('level') || 1), Number(params.get('diff') ?? 1));
if (demo) {
  startRun();
  // walk partway toward the exit so the map is partly filled and HUD is live
  const path = findPath(state.maze, state.start, state.exit);
  const stop = path[Math.floor(path.length * Number(params.get('walk') || 0.45))];
  state.player.cell = stop; state.player.x = stop.x; state.player.y = stop.y;
  state.steps = Math.floor(path.length * 0.45) + 17;
  state.time = Number(params.get('time') || 83.4);
  state.score = Number(params.get('score') || 450);
  if (params.has('gems')) state.gems.slice(0, Number(params.get('gems'))).forEach((g) => { g.taken = true; });
  if (params.has('key')) state.key.taken = true;
  // reveal the walked corridor on the minimap
  for (const c of path.slice(0, Math.floor(path.length * 0.5))) {
    state.explored.add(c);
    for (const d of DIRS) {
      const n = state.maze.at(c.x + d.dx, c.y + d.dy);
      if (n) state.explored.add(n);
    }
  }
  explore();
  updateHud();
  if (demo === 'title') { state.playing = false; $('overlay').classList.remove('hidden'); }
}
requestAnimationFrame(frame);
