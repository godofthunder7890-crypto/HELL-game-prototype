import { GameState, Vec2, Zombie, SteamHazard } from './types';

const CRANE_RAIL_Y_OFFSET = 120;
const PLAYER_SPEED = 220;
const ZOMBIE_BASE_SPEED = 100;
const CRANE_TRACK_RANGE = 300;
const CRANE_SLIDE_SPEED = 350;
const HOOK_DROP_SPEED = 600;
const HOOK_RETRACT_SPEED = 300;
const HOOK_DAMAGE = 25;
const ZOMBIE_DAMAGE = 8;
const STEAM_DURATION = 3;
const SCORE_PER_SECOND = 10;
const SCORE_PER_ZOMBIE = 50;

export function createInitialState(worldW: number, worldH: number): GameState {
  return {
    player: {
      pos: { x: worldW / 2, y: worldH / 2 + 100 },
      vel: { x: 0, y: 0 },
      hp: 100,
      maxHp: 100,
      radius: 12,
      invincibleTimer: 0,
    },
    zombies: [],
    crane: {
      x: worldW / 2,
      railY: CRANE_RAIL_Y_OFFSET,
      width: 100,
      height: 50,
      hookX: worldW / 2,
      hookY: CRANE_RAIL_Y_OFFSET,
      hookTargetY: 0,
      state: 'idle',
      warningTimer: 0,
      steamTimer: 0,
      steamX: 0,
      steamActive: false,
    },
    steamHazards: [],
    score: 0,
    zombiesKilled: 0,
    survivalTime: 0,
    gameOver: false,
    screenShake: 0,
    camera: { x: 0, y: 0 },
    worldWidth: worldW,
    worldHeight: worldH,
    nextZombieId: 0,
    dialogueQueue: ['SYSTEM ONLINE // SECTOR 7-G INITIALIZED', 'WARNING: SS CRANE ACTIVE // RAIL MOUNT ENGAGED', 'AUDIO SENSORS ONLINE // SCREAM TO DRAW THREATS'],
    currentDialogue: '',
    dialogueCharIndex: 0,
    dialogueTimer: 0,
  };
}

export function update(state: GameState, dt: number, joystick: Vec2) {
  if (state.gameOver) return state;

  // Survival time & score
  state.survivalTime += dt;
  state.score += SCORE_PER_SECOND * dt;

  // Player movement
  const inputLen = Math.sqrt(joystick.x * joystick.x + joystick.y * joystick.y);
  const normX = inputLen > 0 ? joystick.x / inputLen : 0;
  const normY = inputLen > 0 ? joystick.y / inputLen : 0;
  const magnitude = Math.min(inputLen, 1);

  state.player.vel.x = normX * PLAYER_SPEED * magnitude;
  state.player.vel.y = normY * PLAYER_SPEED * magnitude;

  // Check steam hazard collision and block movement
  let blocked = false;
  for (const s of state.steamHazards) {
    if (s.timer > 0) {
      const dx = (state.player.pos.x + state.player.vel.x * dt) - s.x;
      const dy = (state.player.pos.y + state.player.vel.y * dt) - s.y;
      if (Math.abs(dx) < s.width / 2 + state.player.radius && Math.abs(dy) < s.height / 2 + state.player.radius) {
        blocked = true;
        break;
      }
    }
  }

  if (!blocked) {
    state.player.pos.x += state.player.vel.x * dt;
    state.player.pos.y += state.player.vel.y * dt;
  }

  // Clamp to world
  state.player.pos.x = Math.max(state.player.radius, Math.min(state.worldWidth - state.player.radius, state.player.pos.x));
  state.player.pos.y = Math.max(state.player.radius, Math.min(state.worldHeight - state.player.radius, state.player.pos.y));

  // Invincibility
  if (state.player.invincibleTimer > 0) {
    state.player.invincibleTimer -= dt;
  }

  // Screen shake decay
  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - dt * 3);
  }

  // Crane update
  updateCrane(state, dt);

  // Steam hazard timers
  for (const s of state.steamHazards) {
    if (s.timer > 0) {
      s.timer -= dt;
    }
  }
  state.steamHazards = state.steamHazards.filter(s => s.timer > 0);

  // Zombie update
  updateZombies(state, dt);

  // Dialogue
  updateDialogue(state, dt);

  // Check death
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.gameOver = true;
  }

  return state;
}

function updateCrane(state: GameState, dt: number) {
  const c = state.crane;
  const p = state.player;
  const distY = Math.abs(p.pos.y - c.railY);

  switch (c.state) {
    case 'idle': {
      if (distY < CRANE_TRACK_RANGE) {
        c.state = 'tracking';
        addDialogue(state, 'SS CRANE: TARGET DETECTED // TRACKING INITIATED');
      }
      break;
    }
    case 'tracking': {
      if (distY > CRANE_TRACK_RANGE + 50) {
        c.state = 'idle';
        break;
      }
      const dx = p.pos.x - c.x;
      c.x += Math.sign(dx) * Math.min(Math.abs(dx), CRANE_SLIDE_SPEED * dt);

      if (Math.abs(dx) < 20) {
        c.state = 'warning';
        c.warningTimer = 0.5;
        c.hookTargetY = p.pos.y;
        addDialogue(state, 'SS CRANE: COORDINATES LOCKED // HOOK DEPLOY IN 0.5s');
      }
      break;
    }
    case 'warning': {
      c.warningTimer -= dt;
      c.x = p.pos.x; // keep tracking
      if (c.warningTimer <= 0) {
        c.state = 'dropping';
        c.hookY = c.railY;
        addDialogue(state, 'SS CRANE: HOOK DROPPING // IMPACT IMMINENT');
      }
      break;
    }
    case 'dropping': {
      c.hookY += HOOK_DROP_SPEED * dt;
      c.hookX = c.x;

      // Check impact with player or ground
      const hookBottom = c.hookY + 8;
      const dx = Math.abs(c.hookX - p.pos.x);
      const dy = Math.abs(hookBottom - p.pos.y);
      const hitPlayer = dx < 30 && dy < p.radius + 8 && p.invincibleTimer <= 0;

      if (hitPlayer || hookBottom >= state.worldHeight - 20) {
        // Impact!
        state.screenShake = 1;
        if (hitPlayer) {
          p.hp -= HOOK_DAMAGE;
          p.invincibleTimer = 1.5;
          addDialogue(state, `IMPACT // HP: ${Math.ceil(p.hp)}/${p.maxHp}`);
        }

        // Spawn steam hazard
        state.steamHazards.push({
          x: c.hookX,
          y: Math.min(hookBottom, state.worldHeight - 40),
          timer: STEAM_DURATION,
          duration: STEAM_DURATION,
          width: 100,
          height: 60,
        });

        c.state = 'retracting';
        addDialogue(state, 'SS CRANE: STEAM HAZARD ACTIVE // 3s BLOCKADE');
      }
      break;
    }
    case 'retracting': {
      c.hookY -= HOOK_RETRACT_SPEED * dt;
      if (c.hookY <= c.railY) {
        c.hookY = c.railY;
        c.state = 'idle';
      }
      break;
    }
  }
}

function updateZombies(state: GameState, dt: number) {
  const p = state.player;

  for (const z of state.zombies) {
    // Pathfinding: simple chase with slight prediction
    const dx = p.pos.x - z.pos.x;
    const dy = p.pos.y - z.pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 0) {
      z.vel.x = (dx / dist) * z.speed;
      z.vel.y = (dy / dist) * z.speed;
    }

    z.pos.x += z.vel.x * dt;
    z.pos.y += z.vel.y * dt;

    // Clamp to world
    z.pos.x = Math.max(z.radius, Math.min(state.worldWidth - z.radius, z.pos.x));
    z.pos.y = Math.max(z.radius, Math.min(state.worldHeight - z.radius, z.pos.y));

    // Flash timer
    if (z.flashTimer > 0) z.flashTimer -= dt;

    // Damage player on contact
    if (dist < z.radius + p.radius && p.invincibleTimer <= 0) {
      p.hp -= ZOMBIE_DAMAGE;
      p.invincibleTimer = 0.8;
      z.flashTimer = 0.2;
      state.screenShake = 0.4;
      addDialogue(state, `BREACH // HP: ${Math.ceil(p.hp)}/${p.maxHp}`);
    }
  }
}

export function spawnZombies(state: GameState, count: number): GameState {
  const edge = Math.floor(Math.random() * 4);
  for (let i = 0; i < count; i++) {
    let x: number, y: number;
    const margin = 30;
    switch (edge) {
      case 0: x = Math.random() * state.worldWidth; y = -margin; break;
      case 1: x = state.worldWidth + margin; y = Math.random() * state.worldHeight; break;
      case 2: x = Math.random() * state.worldWidth; y = state.worldHeight + margin; break;
      default: x = -margin; y = Math.random() * state.worldHeight; break;
    }

    const zombie: Zombie = {
      pos: { x, y },
      vel: { x: 0, y: 0 },
      speed: ZOMBIE_BASE_SPEED + Math.random() * 40,
      radius: 10,
      hp: 1,
      id: state.nextZombieId++,
      flashTimer: 0,
    };
    state.zombies.push(zombie);
  }
  addDialogue(state, `AUDIO SPIKE // ${count} THREATS SPAWNED AT PERIMETER`);
  return state;
}

function addDialogue(state: GameState, text: string) {
  state.dialogueQueue.push(text);
}

function updateDialogue(state: GameState, dt: number) {
  if (state.currentDialogue.length === 0 && state.dialogueQueue.length > 0) {
    state.currentDialogue = state.dialogueQueue.shift()!;
    state.dialogueCharIndex = 0;
  }

  if (state.currentDialogue.length > 0 && state.dialogueCharIndex < state.currentDialogue.length) {
    state.dialogueCharIndex += Math.ceil(dt * 40);
    if (state.dialogueCharIndex > state.currentDialogue.length) {
      state.dialogueCharIndex = state.currentDialogue.length;
    }
  }

  if (state.dialogueCharIndex >= state.currentDialogue.length) {
    state.dialogueTimer += dt;
    if (state.dialogueTimer > 3) {
      state.currentDialogue = '';
      state.dialogueCharIndex = 0;
      state.dialogueTimer = 0;
    }
  }
}

export function updateCamera(state: GameState, canvasW: number, canvasH: number) {
  const targetX = state.player.pos.x - canvasW / 2;
  const targetY = state.player.pos.y - canvasH / 2;
  const lag = 0.08;
  state.camera.x += (targetX - state.camera.x) * lag;
  state.camera.y += (targetY - state.camera.y) * lag;

  // Clamp camera
  state.camera.x = Math.max(0, Math.min(state.worldWidth - canvasW, state.camera.x));
  state.camera.y = Math.max(0, Math.min(state.worldHeight - canvasH, state.camera.y));
}

export function killZombie(state: GameState, zombieId: number): GameState {
  state.zombies = state.zombies.filter(z => z.id !== zombieId);
  state.zombiesKilled++;
  state.score += SCORE_PER_ZOMBIE;
  return state;
}
