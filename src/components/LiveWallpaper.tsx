import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Sparkles, Waves, Radio, Play, Pause, Sliders, X, Check } from 'lucide-react';

export type WallpaperMode = 'network' | 'aurora' | 'radar';
export type IntensityMode = 'subtle' | 'balanced' | 'vivid';

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  glowColor: string;
  type: 'lost' | 'found' | 'neutral';
  pulse: number;
  pulseSpeed: number;
}

interface PulsePacket {
  fromNode: number;
  toNode: number;
  progress: number;
  speed: number;
  color: string;
}

interface RadarPing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  label?: string;
}

export const LiveWallpaper: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // User preferences with localStorage persistence
  const [mode, setMode] = useState<WallpaperMode>(() => {
    try {
      return (localStorage.getItem('retriva_wallpaper_mode') as WallpaperMode) || 'network';
    } catch {
      return 'network';
    }
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(() => {
    try {
      return localStorage.getItem('retriva_wallpaper_play') !== 'false';
    } catch {
      return true;
    }
  });

  const [intensity, setIntensity] = useState<IntensityMode>(() => {
    try {
      return (localStorage.getItem('retriva_wallpaper_intensity') as IntensityMode) || 'balanced';
    } catch {
      return 'balanced';
    }
  });

  const [mouseReact, setMouseReact] = useState<boolean>(true);
  const [panelOpen, setPanelOpen] = useState<boolean>(false);

  // Refs for animation loop state to avoid re-binding
  const animFrameRef = useRef<number | null>(null);
  const mouseRef = useRef<{ x: number; y: number; active: boolean }>({ x: -1000, y: -1000, active: false });
  const timeRef = useRef<number>(0);

  // Save changes to localStorage
  const handleSetMode = (newMode: WallpaperMode) => {
    setMode(newMode);
    try {
      localStorage.setItem('retriva_wallpaper_mode', newMode);
    } catch (e) {
      console.warn('Could not save wallpaper mode:', e);
    }
  };

  const handleTogglePlay = () => {
    setIsPlaying(prev => {
      const next = !prev;
      try {
        localStorage.setItem('retriva_wallpaper_play', String(next));
      } catch (e) {
        console.warn('Could not save wallpaper play state:', e);
      }
      return next;
    });
  };

  const handleSetIntensity = (newIntensity: IntensityMode) => {
    setIntensity(newIntensity);
    try {
      localStorage.setItem('retriva_wallpaper_intensity', newIntensity);
    } catch (e) {
      console.warn('Could not save wallpaper intensity:', e);
    }
  };

  // Canvas initialization and animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    // Multipliers based on intensity
    const intensityMultiplier = intensity === 'subtle' ? 0.6 : intensity === 'vivid' ? 1.4 : 1.0;

    // Nodes for 'network' mode
    const nodes: Node[] = [];
    const pulsePackets: PulsePacket[] = [];
    const nodeCount = Math.min(Math.floor((window.innerWidth * window.innerHeight) / 22000), 55);

    // Radar pings for 'radar' mode
    const radarPings: RadarPing[] = [];
    let radarAngle = 0;

    const resize = () => {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.scale(dpr, dpr);

      // Re-seed or clamp nodes
      if (nodes.length === 0) {
        for (let i = 0; i < nodeCount; i++) {
          const isFound = Math.random() > 0.5;
          nodes.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.45,
            vy: (Math.random() - 0.5) * 0.45,
            radius: Math.random() * 2.2 + 1.2,
            color: isFound ? '#38bdf8' : '#fb7185', // cyan vs coral
            glowColor: isFound ? 'rgba(56, 189, 248, 0.4)' : 'rgba(251, 113, 133, 0.4)',
            type: isFound ? 'found' : 'lost',
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: 0.02 + Math.random() * 0.03,
          });
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);

    // Passive pointer tracking
    const handlePointerMove = (e: MouseEvent) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      mouseRef.current.active = true;
    };

    const handlePointerLeave = () => {
      mouseRef.current.active = false;
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('mouseleave', handlePointerLeave, { passive: true });

    // Handle tab visibility (pause when backgrounded to conserve CPU)
    let isTabVisible = !document.hidden;
    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && isPlaying) {
        lastTime = performance.now();
        animFrameRef.current = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let lastTime = performance.now();

    // Spawn radar pings occasionally
    let lastPingSpawn = 0;

    const render = (now: number) => {
      if (!isPlaying) {
        // Draw one static frame and stop
        drawFrame(now, 0);
        return;
      }

      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      timeRef.current += delta;

      drawFrame(now, delta);

      if (isTabVisible) {
        animFrameRef.current = requestAnimationFrame(render);
      }
    };

    const drawFrame = (now: number, delta: number) => {
      if (!ctx) return;

      const t = timeRef.current;

      // Base background: Deep rich dark obsidian/slate
      ctx.fillStyle = '#0b0f17';
      ctx.fillRect(0, 0, width, height);

      // --- LAYER 1: Ambient Living Glow Orbs (Subtle deep gradient mist) ---
      const orb1X = width * 0.25 + Math.sin(t * 0.2) * 140;
      const orb1Y = height * 0.3 + Math.cos(t * 0.25) * 100;
      const orb1Radius = Math.max(width, height) * 0.45;
      const orb1Grad = ctx.createRadialGradient(orb1X, orb1Y, 0, orb1X, orb1Y, orb1Radius);
      orb1Grad.addColorStop(0, `rgba(14, 165, 233, ${0.07 * intensityMultiplier})`); // Sky cyan
      orb1Grad.addColorStop(0.5, `rgba(59, 130, 246, ${0.03 * intensityMultiplier})`);
      orb1Grad.addColorStop(1, 'rgba(11, 15, 23, 0)');
      ctx.fillStyle = orb1Grad;
      ctx.fillRect(0, 0, width, height);

      const orb2X = width * 0.78 + Math.cos(t * 0.18) * 150;
      const orb2Y = height * 0.65 + Math.sin(t * 0.22) * 110;
      const orb2Radius = Math.max(width, height) * 0.48;
      const orb2Grad = ctx.createRadialGradient(orb2X, orb2Y, 0, orb2X, orb2Y, orb2Radius);
      orb2Grad.addColorStop(0, `rgba(99, 102, 241, ${0.06 * intensityMultiplier})`); // Indigo
      orb2Grad.addColorStop(0.5, `rgba(168, 85, 247, ${0.025 * intensityMultiplier})`);
      orb2Grad.addColorStop(1, 'rgba(11, 15, 23, 0)');
      ctx.fillStyle = orb2Grad;
      ctx.fillRect(0, 0, width, height);

      // Mode-specific drawing
      if (mode === 'network') {
        renderNetworkMode(ctx, width, height, t, delta, intensityMultiplier);
      } else if (mode === 'aurora') {
        renderAuroraMode(ctx, width, height, t, delta, intensityMultiplier);
      } else if (mode === 'radar') {
        renderRadarMode(ctx, width, height, t, delta, now, intensityMultiplier);
      }

      // Vignette border for clean SaaS contrast around page margins
      const vignette = ctx.createRadialGradient(
        width / 2, height / 2, Math.max(width, height) * 0.35,
        width / 2, height / 2, Math.max(width, height) * 0.75
      );
      vignette.addColorStop(0, 'rgba(11, 15, 23, 0)');
      vignette.addColorStop(1, 'rgba(11, 15, 23, 0.4)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    };

    // --- MODE 1: SIGNAL NETWORK (Interactive Constellation) ---
    const renderNetworkMode = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      mult: number
    ) => {
      const mouse = mouseRef.current;
      const maxConnectDist = 145;

      // Update nodes
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];

        if (isPlaying && dt > 0) {
          node.x += node.vx;
          node.y += node.vy;

          // Boundary bounce with gentle cushion
          if (node.x < 20) { node.x = 20; node.vx *= -1; }
          if (node.x > w - 20) { node.x = w - 20; node.vx *= -1; }
          if (node.y < 20) { node.y = 20; node.vy *= -1; }
          if (node.y > h - 20) { node.y = h - 20; node.vy *= -1; }

          // Subtle pulse
          node.pulse += node.pulseSpeed;

          // Mouse gentle repulsion or attraction
          if (mouseReact && mouse.active) {
            const dx = mouse.x - node.x;
            const dy = mouse.y - node.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 180 && dist > 1) {
              const force = (180 - dist) / 180 * 0.45;
              node.x -= (dx / dist) * force;
              node.y -= (dy / dist) * force;
            }
          }
        }
      }

      // Draw connection lines between nearby nodes
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < maxConnectDist) {
            const alpha = (1 - dist / maxConnectDist) * 0.22 * mult;
            // Cross-connection color (Lost to Found forms an AI match link)
            const isMatch = a.type !== b.type;
            
            c.beginPath();
            c.moveTo(a.x, a.y);
            c.lineTo(b.x, b.y);

            if (isMatch) {
              c.strokeStyle = `rgba(56, 189, 248, ${alpha * 1.3})`; // Cyan match tether
            } else {
              c.strokeStyle = `rgba(148, 163, 184, ${alpha * 0.6})`; // Slate link
            }
            c.lineWidth = isMatch ? 1.0 : 0.6;
            c.stroke();

            // Spawn pulse packets occasionally on match lines
            if (isMatch && Math.random() < 0.0012 * mult && pulsePackets.length < 12) {
              pulsePackets.push({
                fromNode: i,
                toNode: j,
                progress: 0,
                speed: 0.008 + Math.random() * 0.012,
                color: '#38bdf8'
              });
            }
          }
        }

        // Draw connections to mouse cursor if near
        if (mouseReact && mouse.active) {
          const dx = mouse.x - a.x;
          const dy = mouse.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 160) {
            const alpha = (1 - dist / 160) * 0.35 * mult;
            c.beginPath();
            c.moveTo(a.x, a.y);
            c.lineTo(mouse.x, mouse.y);
            c.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            c.lineWidth = 1.0;
            c.stroke();
          }
        }
      }

      // Render traveling pulse packets
      for (let p = pulsePackets.length - 1; p >= 0; p--) {
        const pkt = pulsePackets[p];
        if (isPlaying && dt > 0) {
          pkt.progress += pkt.speed;
        }

        if (pkt.progress >= 1) {
          pulsePackets.splice(p, 1);
          continue;
        }

        const a = nodes[pkt.fromNode];
        const b = nodes[pkt.toNode];
        if (!a || !b) {
          pulsePackets.splice(p, 1);
          continue;
        }

        const px = a.x + (b.x - a.x) * pkt.progress;
        const py = a.y + (b.y - a.y) * pkt.progress;

        c.beginPath();
        c.arc(px, py, 2.2, 0, Math.PI * 2);
        c.fillStyle = pkt.color;
        c.shadowColor = pkt.color;
        c.shadowBlur = 8;
        c.fill();
        c.shadowBlur = 0;
      }

      // Render nodes
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const pulseFactor = Math.sin(node.pulse) * 0.4 + 1.0;
        const curRadius = node.radius * pulseFactor;

        // Outer faint aura
        c.beginPath();
        c.arc(node.x, node.y, curRadius * 2.8, 0, Math.PI * 2);
        c.fillStyle = node.glowColor;
        c.fill();

        // Inner solid core
        c.beginPath();
        c.arc(node.x, node.y, curRadius, 0, Math.PI * 2);
        c.fillStyle = node.color;
        c.fill();
      }
    };

    // --- MODE 2: CELESTIAL AURORA WAVES ---
    const renderAuroraMode = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      mult: number
    ) => {
      // 3 Ribbon waves of flowing luminous gradient
      const waveCount = 3;
      for (let wave = 0; wave < waveCount; wave++) {
        c.beginPath();
        const baseHeight = h * (0.28 + wave * 0.22);
        c.moveTo(0, h);

        for (let x = 0; x <= w; x += 15) {
          const yOffset =
            Math.sin(x * 0.003 + t * 0.6 + wave * 1.5) * 60 +
            Math.cos(x * 0.006 - t * 0.4) * 35;
          const y = baseHeight + yOffset;
          if (x === 0) {
            c.lineTo(x, y);
          } else {
            c.lineTo(x, y);
          }
        }

        c.lineTo(w, h);
        c.closePath();

        const grad = c.createLinearGradient(0, baseHeight - 80, 0, h);
        if (wave === 0) {
          grad.addColorStop(0, `rgba(56, 189, 248, ${0.12 * mult})`); // Cyan
          grad.addColorStop(0.5, `rgba(59, 130, 246, ${0.04 * mult})`);
          grad.addColorStop(1, 'rgba(11, 15, 23, 0)');
        } else if (wave === 1) {
          grad.addColorStop(0, `rgba(168, 85, 247, ${0.09 * mult})`); // Purple
          grad.addColorStop(0.6, `rgba(99, 102, 241, ${0.03 * mult})`);
          grad.addColorStop(1, 'rgba(11, 15, 23, 0)');
        } else {
          grad.addColorStop(0, `rgba(14, 165, 233, ${0.08 * mult})`); // Sky
          grad.addColorStop(0.5, `rgba(20, 184, 166, ${0.03 * mult})`);
          grad.addColorStop(1, 'rgba(11, 15, 23, 0)');
        }

        c.fillStyle = grad;
        c.fill();
      }

      // Ambient rising stars/motes
      for (let i = 0; i < 35; i++) {
        const starX = (Math.sin(i * 123.45 + t * 0.1) * 0.5 + 0.5) * w;
        const starY = (Math.cos(i * 678.9 - t * 0.08) * 0.5 + 0.5) * h;
        const starSize = (Math.sin(i * 45.2 + t * 1.2) * 0.5 + 0.5) * 1.8 + 0.8;
        const alpha = (Math.sin(i * 92.1 + t * 1.5) * 0.4 + 0.6) * 0.35 * mult;

        c.beginPath();
        c.arc(starX, starY, starSize, 0, Math.PI * 2);
        c.fillStyle = `rgba(224, 242, 254, ${alpha})`;
        c.fill();
      }
    };

    // --- MODE 3: RADAR SCAN & BEACONS ---
    const renderRadarMode = (
      c: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      dt: number,
      now: number,
      mult: number
    ) => {
      const centerX = w * 0.5;
      const centerY = h * 0.45;
      const maxRadius = Math.max(w, h) * 0.6;

      // Perspective grid lines
      c.strokeStyle = `rgba(255, 255, 255, ${0.02 * mult})`;
      c.lineWidth = 1;
      const gridSize = 70;
      for (let x = 0; x < w; x += gridSize) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, h);
        c.stroke();
      }
      for (let y = 0; y < h; y += gridSize) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }

      // Radar concentric rings
      const ringCount = 5;
      for (let r = 1; r <= ringCount; r++) {
        const ringRad = (maxRadius / ringCount) * r;
        c.beginPath();
        c.arc(centerX, centerY, ringRad, 0, Math.PI * 2);
        c.strokeStyle = `rgba(56, 189, 248, ${0.04 * mult})`;
        c.lineWidth = 1;
        c.stroke();
      }

      // Radar crosshairs
      c.beginPath();
      c.moveTo(centerX - maxRadius, centerY);
      c.lineTo(centerX + maxRadius, centerY);
      c.moveTo(centerX, centerY - maxRadius);
      c.lineTo(centerX, centerY + maxRadius);
      c.strokeStyle = `rgba(56, 189, 248, ${0.04 * mult})`;
      c.stroke();

      // Sweeping radar beam
      if (isPlaying && dt > 0) {
        radarAngle += dt * 0.75;
      }

      c.save();
      c.translate(centerX, centerY);
      c.rotate(radarAngle);

      // Radar sweep wedge gradient
      const sweepGrad = c.createRadialGradient(0, 0, 0, 0, 0, maxRadius);
      sweepGrad.addColorStop(0, `rgba(56, 189, 248, ${0.2 * mult})`);
      sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, maxRadius, -Math.PI * 0.25, 0);
      c.closePath();
      c.fillStyle = sweepGrad;
      c.fill();

      // Lead line of the sweep
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(maxRadius, 0);
      c.strokeStyle = `rgba(186, 230, 253, ${0.35 * mult})`;
      c.lineWidth = 1.5;
      c.stroke();

      c.restore();

      // Randomly spawn lost & found radar pings
      if (isPlaying && now - lastPingSpawn > 1800) {
        lastPingSpawn = now;
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * (maxRadius * 0.75) + 60;
        const isFound = Math.random() > 0.45;
        radarPings.push({
          x: centerX + Math.cos(angle) * dist,
          y: centerY + Math.sin(angle) * dist,
          radius: 2,
          maxRadius: 28,
          alpha: 0.9,
          color: isFound ? '#38bdf8' : '#fb7185',
          label: isFound ? 'FOUND BEACON' : 'LOST SIGNAL',
        });
      }

      // Update and draw radar pings
      for (let i = radarPings.length - 1; i >= 0; i--) {
        const ping = radarPings[i];
        if (isPlaying && dt > 0) {
          ping.radius += dt * 14;
          ping.alpha -= dt * 0.28;
        }

        if (ping.alpha <= 0) {
          radarPings.splice(i, 1);
          continue;
        }

        // Concentric expanding ring
        c.beginPath();
        c.arc(ping.x, ping.y, ping.radius, 0, Math.PI * 2);
        c.strokeStyle = ping.color === '#38bdf8' 
          ? `rgba(56, 189, 248, ${ping.alpha * mult})` 
          : `rgba(251, 113, 133, ${ping.alpha * mult})`;
        c.lineWidth = 1.2;
        c.stroke();

        // Core marker
        c.beginPath();
        c.arc(ping.x, ping.y, 3, 0, Math.PI * 2);
        c.fillStyle = ping.color;
        c.fill();
      }
    };

    // Start loop
    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [mode, isPlaying, intensity, mouseReact]);

  return (
    <>
      {/* Background Canvas (Fixed, covers full viewport behind all content) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0"
      />

      {/* Subtle Bottom-Left Live Wallpaper Controller Pill */}
      <div className="fixed bottom-6 left-6 z-40">
        {!panelOpen ? (
          <button
            onClick={() => setPanelOpen(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-full bg-[#111726]/90 hover:bg-[#161f33] border border-white/[0.12] hover:border-white/[0.22] text-slate-300 hover:text-white shadow-lg shadow-black/40 backdrop-blur-md text-xs font-medium transition-all cursor-pointer group"
            title="Configure Creative Live Wallpaper"
            aria-label="Configure Creative Live Wallpaper"
          >
            <div className="relative flex items-center justify-center">
              {mode === 'network' && <Radio className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />}
              {mode === 'aurora' && <Waves className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />}
              {mode === 'radar' && <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-pulse" />}
            </div>
            <span className="hidden sm:inline text-[11px] text-slate-300 group-hover:text-white font-mono">
              Live Wallpaper
            </span>
            <span className={`w-1.5 h-1.5 rounded-full ${isPlaying ? 'bg-emerald-400' : 'bg-slate-500'}`} />
          </button>
        ) : (
          <div className="w-72 p-4 rounded-2xl bg-[#0f1523]/95 border border-white/[0.15] shadow-2xl shadow-black/80 backdrop-blur-xl text-slate-100 text-xs space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span className="font-semibold text-white tracking-tight">Creative Live Wallpaper</span>
              </div>
              <button
                onClick={() => setPanelOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Close settings"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mode Selector */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Theme Mode</label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => handleSetMode('network')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all flex flex-col items-center gap-1 cursor-pointer ${
                    mode === 'network'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-xs'
                      : 'bg-white/[0.03] text-slate-400 hover:text-white border border-white/[0.05]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>Signals</span>
                </button>

                <button
                  onClick={() => handleSetMode('aurora')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all flex flex-col items-center gap-1 cursor-pointer ${
                    mode === 'aurora'
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-xs'
                      : 'bg-white/[0.03] text-slate-400 hover:text-white border border-white/[0.05]'
                  }`}
                >
                  <Waves className="w-3.5 h-3.5" />
                  <span>Aurora</span>
                </button>

                <button
                  onClick={() => handleSetMode('radar')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all flex flex-col items-center gap-1 cursor-pointer ${
                    mode === 'radar'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-xs'
                      : 'bg-white/[0.03] text-slate-400 hover:text-white border border-white/[0.05]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Radar</span>
                </button>
              </div>
            </div>

            {/* Intensity / Glow Setting */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Atmosphere Intensity</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['subtle', 'balanced', 'vivid'] as IntensityMode[]).map((level) => (
                  <button
                    key={level}
                    onClick={() => handleSetIntensity(level)}
                    className={`py-1 rounded-md text-[11px] capitalize font-medium transition-colors cursor-pointer ${
                      intensity === level
                        ? 'bg-white/[0.12] text-white border border-white/[0.2]'
                        : 'bg-white/[0.02] text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles (Play/Pause & Mouse Interaction) */}
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <button
                onClick={handleTogglePlay}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white text-[11px] font-medium transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3 h-3 text-amber-400" />
                    <span>Pause Motion</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-emerald-400" />
                    <span>Resume Motion</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setMouseReact(prev => !prev)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  mouseReact
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'bg-white/[0.03] text-slate-400 hover:text-white'
                }`}
                title="Respond to cursor movement"
              >
                Interactive: {mouseReact ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
