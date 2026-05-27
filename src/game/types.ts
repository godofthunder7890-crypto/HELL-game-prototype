export interface Vec2 {
  x: number;
  y: number;
}

export interface Player {
  pos: Vec2;
  vel: Vec2;
  hp: number;
  maxHp: number;
  radius: number;
  invincibleTimer: number;
}

export interface Zombie {
  pos: Vec2;
  vel: Vec2;
  speed: number;
  radius: number;
  hp: number;
  id: number;
  flashTimer: number;
}

export interface Crane {
  x: number;
  railY: number;
  width: number;
  height: number;
  hookX: number;
  hookY: number;
  hookTargetY: number;
  state: 'idle' | 'tracking' | 'warning' | 'dropping' | 'retracting';
  warningTimer: number;
  steamTimer: number;
  steamX: number;
  steamActive: boolean;
}

export interface SteamHazard {
  x: number;
  y: number;
  timer: number;
  duration: number;
  width: number;
  height: number;
}

export interface GameState {
  player: Player;
  zombies: Zombie[];
  crane: Crane;
  steamHazards: SteamHazard[];
  score: number;
  zombiesKilled: number;
  survivalTime: number;
  gameOver: boolean;
  screenShake: number;
  camera: Vec2;
  worldWidth: number;
  worldHeight: number;
  nextZombieId: number;
  dialogueQueue: string[];
  currentDialogue: string;
  dialogueCharIndex: number;
  dialogueTimer: number;
}
