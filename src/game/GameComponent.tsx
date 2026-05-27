import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Heart, Skull, Volume2, RotateCcw, Crosshair, Download } from 'lucide-react';
import { Vec2, GameState } from './types';
import { createInitialState, update, updateCamera, spawnZombies } from './engine';
import { render } from './renderer';
import { insertGameSession } from '../lib/supabaseClient';
import { exportProjectAsZip } from '../lib/exportProject';

const WORLD_W = 2000;
const WORLD_H = 2000;
const TICK = 1 / 60;

interface JoystickState {
  active: boolean;
  origin: Vec2;
  current: Vec2;
  vector: Vec2;
}

export default function GameComponent() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(createInitialState(WORLD_W, WORLD_H));
  const joystickRef = useRef<JoystickState>({
    active: false,
    origin: { x: 0, y: 0 },
    current: { x: 0, y: 0 },
    vector: { x: 0, y: 0 },
  });
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  const [hp, setHp] = useState(100);
  const [maxHp] = useState(100);
  const [score, setScore] = useState(0);
  const [survivalTime, setSurvivalTime] = useState(0);
  const [zombiesKilled, setZombiesKilled] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [dialogue, setDialogue] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [joystickKnob, setJoystickKnob] = useState<Vec2>({ x: 0, y: 0 });
  const [joystickActive, setJoystickActive] = useState(false);
  const [finalStats, setFinalStats] = useState({ score: 0, time: 0, kills: 0 });
  const [exporting, setExporting] = useState(false);

  const telemetrySentRef = useRef(false);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (timestamp: number) => {
      if (lastTimeRef.current === 0) lastTimeRef.current = timestamp;
      let dt = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;
      dt = Math.min(dt, 0.05);

      const js = joystickRef.current;
      stateRef.current = update(stateRef.current, dt, js.vector);
      updateCamera(stateRef.current, canvas.width, canvas.height);
      render(ctx, stateRef.current, canvas.width, canvas.height, timestamp);

      const s = stateRef.current;
      setHp(Math.ceil(s.player.hp));
      setScore(Math.ceil(s.score));
      setSurvivalTime(s.survivalTime);
      setZombiesKilled(s.zombiesKilled);
      setDialogue(s.currentDialogue.substring(0, s.dialogueCharIndex));
      setShaking(s.screenShake > 0.3);

      if (s.gameOver && !gameOver) {
        setGameOver(true);
        setFinalStats({ score: Math.ceil(s.score), time: Math.ceil(s.survivalTime), kills: s.zombiesKilled });
        if (!telemetrySentRef.current) {
          telemetrySentRef.current = true;
          insertGameSession({ score: Math.ceil(s.score), survival_time: Math.ceil(s.survivalTime), zombies_killed: s.zombiesKilled });
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
    };
  }, [gameOver]);

  const JOYSTICK_RADIUS = 50;
  const KNOB_RADIUS = 22;

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joystickRef.current = {
      active: true,
      origin: { x: cx, y: cy },
      current: { x: e.clientX, y: e.clientY },
      vector: { x: 0, y: 0 },
    };
    setJoystickActive(true);
    setJoystickKnob({ x: 0, y: 0 });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const js = joystickRef.current;
    if (!js.active) return;
    const dx = e.clientX - js.origin.x;
    const dy = e.clientY - js.origin.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const clampedDist = Math.min(dist, JOYSTICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;
    js.vector = { x: knobX / JOYSTICK_RADIUS, y: knobY / JOYSTICK_RADIUS };
    setJoystickKnob({ x: knobX, y: knobY });
  }, []);

  const handlePointerUp = useCallback(() => {
    joystickRef.current.active = false;
    joystickRef.current.vector = { x: 0, y: 0 };
    setJoystickActive(false);
    setJoystickKnob({ x: 0, y: 0 });
  }, []);

  const handleScream = useCallback(() => {
    if (stateRef.current.gameOver) return;
    setMicLevel(100);
    spawnZombies(stateRef.current, 3);
    setTimeout(() => setMicLevel(60), 200);
    setTimeout(() => setMicLevel(30), 400);
    setTimeout(() => setMicLevel(10), 600);
    setTimeout(() => setMicLevel(0), 900);
  }, []);

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      await exportProjectAsZip();
    } catch (e) {
      console.error('Export failed:', e);
    }
    setExporting(false);
  }, []);

  const handleRestart = useCallback(() => {
    stateRef.current = createInitialState(WORLD_W, WORLD_H);
    telemetrySentRef.current = false;
    setGameOver(false);
    setHp(100);
    setScore(0);
    setSurvivalTime(0);
    setZombiesKilled(0);
    setDialogue('');
    lastTimeRef.current = 0;
  }, []);

  const formatTime = (t: number) => {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const hpPercent = (hp / maxHp) * 100;
  const hpCritical = hp <= 30;
  const hpColor = hpCritical ? '#FF0033' : hp <= 60 ? '#FF8800' : '#00FF88';

  return (
    <div className={`relative w-screen h-screen bg-black overflow-hidden select-none ${shaking ? 'shake' : ''}`}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Top Center Dialogue */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 w-[90%] max-w-[600px] z-10 pointer-events-none">
        <div className="relative bg-black/70 border border-red-900/60 rounded px-4 py-2 backdrop-blur-sm">
          <div className="absolute top-0 left-3 h-[2px] w-16 bg-red-500/60" />
          <div className="absolute bottom-0 right-3 h-[2px] w-16 bg-red-500/60" />
          <p className="text-red-400 text-xs sm:text-sm font-mono tracking-wider leading-relaxed min-h-[1.5em]">
            {dialogue}
            {dialogue && <span className="animate-pulse text-red-500">|</span>}
          </p>
          <div className="absolute top-1 right-2 text-[8px] text-red-900 font-mono">SYS.LOG</div>
        </div>
      </div>

      {/* Download ZIP Button - Top Right */}
      <button
        onClick={handleExport}
        disabled={exporting}
        className="absolute top-4 right-4 z-20 flex items-center gap-2 px-4 py-2 rounded border-2 font-mono text-xs tracking-wider
          transition-all active:scale-95"
        style={{
          borderColor: '#FF0033',
          backgroundColor: exporting ? 'rgba(255,0,51,0.15)' : 'rgba(255,0,51,0.08)',
          color: '#FF0033',
          boxShadow: '0 0 12px rgba(255,0,51,0.4), 0 0 24px rgba(255,0,51,0.2)',
        }}
      >
        <Download size={14} />
        {exporting ? 'PACKING...' : 'DOWNLOAD ZIP'}
      </button>

      {/* Bottom HUD */}
      <div className="absolute bottom-0 left-0 right-0 z-10 pointer-events-none">
        <div className="flex items-end justify-between px-3 pb-3 sm:px-6 sm:pb-4">
          <div className="flex flex-col gap-2 pointer-events-auto">
            <div className="flex items-center gap-2">
              <Heart size={18} className={hpCritical ? 'text-red-500 health-flash' : 'text-red-400'} fill={hpCritical ? '#FF0033' : '#FF4444'} />
              <div className="w-32 sm:w-44 h-4 bg-gray-900/80 rounded-sm border border-red-900/40 overflow-hidden relative">
                <div
                  className="h-full transition-all duration-300 rounded-sm"
                  style={{ width: `${hpPercent}%`, backgroundColor: hpColor, boxShadow: `0 0 8px ${hpColor}` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono text-white/90 font-bold">
                  {hp}/{maxHp}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-red-300/80 flex items-center gap-1">
                <Crosshair size={12} className="text-red-400" />
                {formatTime(survivalTime)}
              </span>
              <span className="text-amber-400/90 flex items-center gap-1">
                <Skull size={12} className="text-amber-400" />
                {zombiesKilled}
              </span>
              <span className="text-green-400/80">SCR: {score}</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 pointer-events-auto">
            <div className="flex items-center gap-2">
              <Volume2 size={14} className={micLevel > 0 ? 'text-red-400' : 'text-gray-600'} />
              <div className="w-20 h-3 bg-gray-900/80 rounded-sm border border-red-900/30 overflow-hidden">
                <div
                  className="h-full transition-all duration-100 rounded-sm"
                  style={{
                    width: `${micLevel}%`,
                    backgroundColor: micLevel > 70 ? '#FF0033' : micLevel > 30 ? '#FF8800' : '#336633',
                    boxShadow: micLevel > 50 ? '0 0 6px #FF0033' : 'none',
                  }}
                />
              </div>
            </div>
            <button
              onClick={handleScream}
              disabled={gameOver}
              className="px-4 py-2 bg-red-950/80 border border-red-700/60 rounded text-red-400 text-xs font-mono tracking-wider
                hover:bg-red-900/80 hover:border-red-500 active:scale-95 transition-all
                disabled:opacity-30 disabled:cursor-not-allowed relative overflow-hidden"
            >
              <span className="relative z-10">SIMULATE SCREAM</span>
              <div className="absolute inset-0 bg-gradient-to-t from-red-900/20 to-transparent" />
            </button>
          </div>
        </div>
      </div>

      {/* Virtual Joystick */}
      <div
        className="absolute bottom-6 left-6 sm:bottom-8 sm:left-8 z-20 touch-none"
        style={{ width: JOYSTICK_RADIUS * 2 + 20, height: JOYSTICK_RADIUS * 2 + 20 }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          className="absolute rounded-full border-2 transition-colors"
          style={{
            left: 10,
            top: 10,
            width: JOYSTICK_RADIUS * 2,
            height: JOYSTICK_RADIUS * 2,
            borderColor: joystickActive ? 'rgba(255, 0, 51, 0.5)' : 'rgba(255, 0, 51, 0.2)',
            backgroundColor: joystickActive ? 'rgba(255, 0, 51, 0.08)' : 'rgba(255, 0, 51, 0.03)',
          }}
        >
          <div
            className="absolute rounded-full transition-colors"
            style={{
              width: KNOB_RADIUS * 2,
              height: KNOB_RADIUS * 2,
              left: JOYSTICK_RADIUS - KNOB_RADIUS + joystickKnob.x,
              top: JOYSTICK_RADIUS - KNOB_RADIUS + joystickKnob.y,
              backgroundColor: joystickActive ? 'rgba(255, 0, 51, 0.6)' : 'rgba(255, 0, 51, 0.25)',
              boxShadow: joystickActive ? '0 0 12px rgba(255, 0, 51, 0.5)' : '0 0 4px rgba(255, 0, 51, 0.2)',
            }}
          />
        </div>
      </div>

      {/* Game Over Overlay */}
      {gameOver && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 backdrop-blur-sm">
          <div className="text-center px-6">
            <h1 className="text-5xl sm:text-7xl font-mono font-bold text-red-600 tracking-widest mb-2"
                style={{ textShadow: '0 0 30px rgba(255,0,51,0.6), 0 0 60px rgba(255,0,51,0.3)' }}>
              HELL
            </h1>
            <p className="text-red-400/60 text-sm font-mono mb-8 tracking-wider">SYSTEM TERMINATED</p>

            <div className="bg-black/60 border border-red-900/40 rounded-lg p-6 mb-8 max-w-sm mx-auto text-left">
              <div className="space-y-3 font-mono text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">FINAL SCORE</span>
                  <span className="text-green-400">{finalStats.score}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">SURVIVAL TIME</span>
                  <span className="text-red-400">{formatTime(finalStats.time)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">THREATS NEUTRALIZED</span>
                  <span className="text-amber-400">{finalStats.kills}</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleRestart}
              className="inline-flex items-center gap-2 px-6 py-3 bg-red-950/80 border border-red-600/60 rounded
                text-red-300 font-mono text-sm tracking-wider hover:bg-red-900/80 hover:border-red-400
                active:scale-95 transition-all"
            >
              <RotateCcw size={16} />
              REINITIALIZE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
