import { GameState, Vec2 } from './types';

const NEON_RED = '#FF0033';
const GRID_COLOR = 'rgba(255, 0, 51, 0.07)';
const PLAYER_COLOR = '#00FF88';
const ZOMBIE_COLOR = '#CC0033';

function drawGrid(ctx: CanvasRenderingContext2D, cam: Vec2, w: number, h: number, time: number) {
  const spacing = 60;
  const offsetX = -cam.x % spacing;
  const offsetY = -cam.y % spacing;
  const pulse = 0.07 + Math.sin(time * 0.002) * 0.02;

  ctx.strokeStyle = `rgba(255, 0, 51, ${pulse})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offsetX; x < w; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = offsetY; y < h; y += spacing) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

function drawBoundaries(ctx: CanvasRenderingContext2D, state: GameState, cam: Vec2, w: number, h: number, time: number) {
  const flash = 0.5 + Math.sin(time * 0.006) * 0.5;
  ctx.save();
  ctx.shadowColor = NEON_RED;
  ctx.shadowBlur = 15 + flash * 10;
  ctx.strokeStyle = NEON_RED;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.6 + flash * 0.4;

  const bw = state.worldWidth;
  const bh = state.worldHeight;
  const left = -cam.x;
  const top = -cam.y;
  const right = bw - cam.x;
  const bottom = bh - cam.y;

  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, state: GameState, cam: Vec2) {
  const p = state.player;
  const sx = p.pos.x - cam.x;
  const sy = p.pos.y - cam.y;

  if (p.invincibleTimer > 0 && Math.floor(p.invincibleTimer * 10) % 2 === 0) return;

  ctx.save();
  ctx.shadowColor = PLAYER_COLOR;
  ctx.shadowBlur = 20;
  ctx.fillStyle = PLAYER_COLOR;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#003322';
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawZombies(ctx: CanvasRenderingContext2D, state: GameState, cam: Vec2) {
  for (const z of state.zombies) {
    const sx = z.pos.x - cam.x;
    const sy = z.pos.y - cam.y;
    const flash = z.flashTimer > 0;

    ctx.save();
    ctx.shadowColor = ZOMBIE_COLOR;
    ctx.shadowBlur = flash ? 30 : 12;
    ctx.fillStyle = flash ? '#FF4444' : ZOMBIE_COLOR;
    ctx.beginPath();
    ctx.arc(sx, sy, z.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#330011';
    ctx.beginPath();
    ctx.arc(sx, sy, z.radius * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCrane(ctx: CanvasRenderingContext2D, state: GameState, cam: Vec2, time: number) {
  const c = state.crane;
  const sx = c.x - cam.x;
  const sy = c.railY - cam.y;

  // Rail tracks
  ctx.save();
  ctx.strokeStyle = '#331111';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0 - cam.x, sy);
  ctx.lineTo(state.worldWidth - cam.x, sy);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0 - cam.x, sy + 8);
  ctx.lineTo(state.worldWidth - cam.x, sy + 8);
  ctx.stroke();

  // Crane body
  ctx.shadowColor = NEON_RED;
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#1a0a0a';
  ctx.strokeStyle = '#551111';
  ctx.lineWidth = 2;
  ctx.fillRect(sx - c.width / 2, sy - c.height, c.width, c.height);
  ctx.strokeRect(sx - c.width / 2, sy - c.height, c.width, c.height);

  // Crane label
  ctx.fillStyle = NEON_RED;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SS CRANE', sx, sy - c.height + 14);

  // Cable
  if (c.state === 'dropping' || c.state === 'retracting') {
    ctx.strokeStyle = '#553333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, c.hookY - cam.y);
    ctx.stroke();

    // Hook
    ctx.fillStyle = '#882222';
    ctx.shadowColor = NEON_RED;
    ctx.shadowBlur = 10;
    ctx.fillRect(sx - 15, c.hookY - cam.y - 8, 30, 16);
    ctx.strokeStyle = NEON_RED;
    ctx.strokeRect(sx - 15, c.hookY - cam.y - 8, 30, 16);
  }

  // Warning circle
  if (c.state === 'warning') {
    const wFlash = Math.sin(time * 0.02) * 0.5 + 0.5;
    ctx.save();
    ctx.strokeStyle = NEON_RED;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.2 + wFlash * 0.5;
    ctx.shadowColor = NEON_RED;
    ctx.shadowBlur = 20;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(sx, c.hookTargetY - cam.y, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.restore();
}

function drawSteamHazards(ctx: CanvasRenderingContext2D, state: GameState, cam: Vec2, time: number) {
  for (const s of state.steamHazards) {
    if (s.timer <= 0) continue;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    const pulse = 1 + Math.sin(time * 0.01) * 0.15;

    ctx.save();
    ctx.globalAlpha = 0.4 + (s.timer / s.duration) * 0.3;
    ctx.fillStyle = 'rgba(200, 200, 200, 0.3)';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
    ctx.shadowBlur = 20;

    const w = s.width * pulse;
    const h = s.height * pulse;
    ctx.beginPath();
    ctx.ellipse(sx, sy, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 100, 100, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

export function render(ctx: CanvasRenderingContext2D, state: GameState, w: number, h: number, time: number) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const cam = { ...state.camera };

  if (state.screenShake > 0) {
    cam.x += (Math.random() - 0.5) * state.screenShake * 10;
    cam.y += (Math.random() - 0.5) * state.screenShake * 10;
  }

  drawGrid(ctx, cam, w, h, time);
  drawBoundaries(ctx, state, cam, w, h, time);
  drawCrane(ctx, state, cam, time);
  drawSteamHazards(ctx, state, cam, time);
  drawPlayer(ctx, state, cam);
  drawZombies(ctx, state, cam, time);
}
