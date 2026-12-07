import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion.ts';

export interface ConfettiBurstProps {
  readonly active?: boolean;
}

const CONFETTI_COLORS = [
  '#d99a4e',
  '#f43f5e',
  '#f6e7b4',
  '#f4a3b0',
  '#a8e0c0',
  '#9db4f0',
  '#f5f07a',
  '#c9aef0',
] as const;

const PARTICLE_COUNT = 84;
const DURATION_MS = 2400;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  angle: number;
  spin: number;
  wobblePhase: number;
  wobbleSpeed: number;
  color: string;
  round: boolean;
}

function createParticles(width: number, height: number): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const leftSide = i % 2 === 0;
    const originX = width * (leftSide ? 0.24 : 0.76);
    const originY = height * 0.32;
    const baseAngle = leftSide ? -Math.PI * 0.34 : -Math.PI * 0.66;
    const spread = (Math.random() - 0.5) * 1.15;
    const speed = 5 + Math.random() * 8.5;
    const theta = baseAngle + spread;
    particles.push({
      x: originX + (Math.random() - 0.5) * 40,
      y: originY + (Math.random() - 0.5) * 24,
      vx: Math.cos(theta) * speed,
      vy: Math.sin(theta) * speed - Math.random() * 2,
      size: 6 + Math.random() * 6,
      aspect: 0.45 + Math.random() * 0.35,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.24,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.08 + Math.random() * 0.08,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: i % 5 === 0,
    });
  }
  return particles;
}

export function ConfettiBurst({ active = true }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!active || reducedMotion) return;
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const ctx = canvas.getContext('2d');
    if (ctx === null) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { width, height };
    };

    let viewport = resize();
    const handleResize = () => {
      viewport = resize();
    };
    window.addEventListener('resize', handleResize);

    const particles = createParticles(viewport.width, viewport.height);
    let startTime: number | null = null;
    let lastTime: number | null = null;
    let rafId = 0;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      if (lastTime === null) lastTime = now;
      const dt = Math.min((now - lastTime) / 16.667, 2.5);
      lastTime = now;

      const elapsed = now - startTime;
      const progress = Math.min(elapsed / DURATION_MS, 1);
      const alpha = progress < 0.68 ? 1 : Math.max(0, (1 - progress) / 0.32);

      ctx.clearRect(0, 0, viewport.width, viewport.height);

      if (alpha > 0) {
        const drag = Math.pow(0.985, dt);
        for (const p of particles) {
          p.vx *= drag;
          p.vy = p.vy * drag + 0.24 * dt;
          p.wobblePhase += p.wobbleSpeed * dt;
          p.x += (p.vx + Math.sin(p.wobblePhase) * 0.65) * dt;
          p.y += p.vy * dt;
          p.angle += p.spin * dt;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          if (p.round) {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const w = p.size;
            const h = p.size * p.aspect;
            ctx.fillRect(-w / 2, -h / 2, w, h);
          }
          ctx.restore();
        }
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, viewport.width, viewport.height);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      ctx.clearRect(0, 0, viewport.width, viewport.height);
    };
  }, [active, reducedMotion]);

  if (!active || reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 size-full"
    />
  );
}
