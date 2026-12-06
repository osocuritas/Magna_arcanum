import { useEffect, useRef } from "react";
import { reducedMotion, soberMode } from "./motion.ts";

const INK = {
  gold: "212, 174, 87",
  amber: "232, 168, 92",
  violet: "176, 140, 214",
} as const;

interface Mote {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  phase: number;
  twinkle: number;
  hue: keyof typeof INK;
}

interface Spark {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  tilt: number;
}

interface Flash {
  x: number;
  y: number;
  life: number;
}

interface ArcaneParticlesProps {
  anchor: { readonly current: HTMLElement | null };
}

export function ArcaneParticles({ anchor }: ArcaneParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const still = reducedMotion() || soberMode();
    const motes: Mote[] = [];
    const sparks: Spark[] = [];
    const flashes: Flash[] = [];
    let running = true;
    let frame = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * ratio));
      canvas.height = Math.max(1, Math.floor(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const seed = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      motes.length = 0;
      sparks.length = 0;
      flashes.length = 0;
      const count = Math.round(Math.min(78, Math.max(32, (width * height) / 24000)));
      for (let index = 0; index < count; index += 1) {
        const roll = Math.random();
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: 0.6 + Math.random() * 1.7,
          speed: 10 + Math.random() * 26,
          drift: 8 + Math.random() * 22,
          phase: Math.random() * Math.PI * 2,
          twinkle: 0.5 + Math.random() * 1.6,
          hue: roll < 0.12 ? "violet" : roll < 0.4 ? "amber" : "gold",
        });
      }
      for (let index = 0; index < 18; index += 1) {
        sparks.push({
          angle: (Math.PI * 2 * index) / 18 + Math.random() * 0.25,
          radius: 0.78 + Math.random() * 0.34,
          speed: (0.18 + Math.random() * 0.28) * (index % 2 === 0 ? 1 : -1),
          size: 1 + Math.random() * 1.5,
          tilt: 1.05 + Math.random() * 0.22,
        });
      }
    };

    const originOf = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const node = anchor.current;
      if (!node) return { x: width / 2, y: height * 0.34, reach: Math.min(width, height) * 0.22 };
      const mark = node.getBoundingClientRect();
      const host = canvas.getBoundingClientRect();
      return {
        x: mark.left + mark.width / 2 - host.left,
        y: mark.top + mark.height / 2 - host.top,
        reach: Math.max(mark.width, mark.height) * 0.48,
      };
    };

    const draw = (time: number) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 2 || height < 2) return;
      const seconds = time / 1000;
      const origin = originOf();
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = "lighter";

      for (const mote of motes) {
        const y = still ? mote.y : ((mote.y - seconds * mote.speed) % (height + 48) + (height + 48)) % (height + 48) - 24;
        const x = still ? mote.x : mote.x + Math.sin(seconds * 0.65 + mote.phase) * mote.drift;
        const alpha = still ? 0.42 : 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(seconds * mote.twinkle + mote.phase));
        const ink = INK[mote.hue];
        context.fillStyle = `rgba(${ink}, ${alpha * 0.28})`;
        context.beginPath();
        context.arc(x, y, mote.radius * 3.4, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = `rgba(${ink}, ${alpha})`;
        context.beginPath();
        context.arc(x, y, mote.radius, 0, Math.PI * 2);
        context.fill();
      }

      for (const spark of sparks) {
        const angle = still ? spark.angle : spark.angle + seconds * spark.speed;
        const place = (turn: number) => ({
          x: origin.x + Math.cos(turn) * origin.reach * spark.radius,
          y: origin.y + Math.sin(turn) * origin.reach * spark.radius * spark.tilt,
        });
        if (!still) {
          const step = Math.sign(spark.speed) * 0.055;
          for (let index = 4; index >= 1; index -= 1) {
            const trail = place(angle - step * index);
            context.fillStyle = `rgba(${INK.gold}, ${0.22 - index * 0.04})`;
            context.beginPath();
            context.arc(trail.x, trail.y, spark.size * (1 - index * 0.14), 0, Math.PI * 2);
            context.fill();
          }
        }
        const head = place(angle);
        context.fillStyle = `rgba(${INK.amber}, 0.92)`;
        context.beginPath();
        context.arc(head.x, head.y, spark.size, 0, Math.PI * 2);
        context.fill();
      }

      if (!still && flashes.length < 4 && Math.random() < 0.016) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.hypot(width, height) * 0.46;
        flashes.push({
          x: origin.x + Math.cos(angle) * distance,
          y: origin.y + Math.sin(angle) * distance,
          life: 0,
        });
      }
      for (let index = flashes.length - 1; index >= 0; index -= 1) {
        const flash = flashes[index];
        if (!flash) continue;
        flash.life += 0.012;
        if (flash.life >= 1) {
          flashes.splice(index, 1);
          continue;
        }
        const x = flash.x + (origin.x - flash.x) * flash.life;
        const y = flash.y + (origin.y - flash.y) * flash.life;
        context.fillStyle = `rgba(255, 236, 196, ${Math.sin(flash.life * Math.PI) * 0.9})`;
        context.beginPath();
        context.arc(x, y, 1.5, 0, Math.PI * 2);
        context.fill();
      }

      context.globalCompositeOperation = "source-over";
    };

    const loop = (time: number) => {
      if (!running) return;
      draw(time);
      if (!running) return;
      frame = window.requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(frame);
        return;
      }
      if (running) return;
      running = true;
      frame = window.requestAnimationFrame(loop);
    };

    let knownWidth = -1;
    let knownHeight = -1;
    const fit = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const changed = width !== knownWidth || height !== knownHeight;
      knownWidth = width;
      knownHeight = height;
      resize();
      if (changed) seed();
      if (still) draw(0);
    };

    fit();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(canvas);

    if (still) draw(0);
    else {
      document.addEventListener("visibilitychange", onVisibility);
      frame = window.requestAnimationFrame(loop);
    }

    return () => {
      running = false;
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [anchor]);

  return <canvas ref={canvasRef} className="arcane-particles" aria-hidden="true" />;
}
