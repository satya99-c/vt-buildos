import React, { useEffect, useRef } from 'react';

interface AmbientCanvasProps {
  theme: 'dark' | 'light';
}

interface NodePt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

interface RippleRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

/**
 * Living architectural backdrop:
 * - Undulating topographic elevation contours (site-survey relief)
 * - Subtle floating space-frame truss nodes with pointer interaction
 * - Leisurely total-station laser survey sweep
 * Lightweight 2D canvas, zero dependencies, adapts cleanly for phones & reduced motion.
 */
export const AmbientCanvas: React.FC<AmbientCanvasProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let isMobile = width < 768;

    const pointer = { x: width * 0.62, y: height * 0.34, tx: width * 0.62, ty: height * 0.34, active: false };
    const ripples: RippleRing[] = [];

    const spawnRipple = (x: number, y: number, strong = false) => {
      ripples.push({
        x,
        y,
        r: 8,
        maxR: strong ? (isMobile ? 220 : 340) : (isMobile ? 140 : 210),
        alpha: strong ? 0.42 : 0.24,
      });
      if (ripples.length > 6) ripples.shift();
    };

    let nodes: NodePt[] = [];
    const seedNodes = () => {
      const count = isMobile ? 16 : 36;
      nodes = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height * 0.88,
        vx: (Math.random() - 0.5) * (isMobile ? 0.16 : 0.24),
        vy: (Math.random() - 0.5) * (isMobile ? 0.12 : 0.18),
        r: Math.random() * 1.4 + 1.0,
        phase: i * 0.7,
      }));
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 768;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedNodes();
    };

    resize();

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };
    const onGlobalClick = (e: PointerEvent) => {
      spawnRipple(e.clientX, e.clientY, false);
    };
    const onPulseEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ x: number; y: number; strong?: boolean }>).detail;
      if (detail) spawnRipple(detail.x, detail.y, Boolean(detail.strong));
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onGlobalClick, { passive: true });
    window.addEventListener('vt:pulse', onPulseEvent);

    let rafId = 0;
    let startTime = performance.now();
    let hidden = document.hidden;

    const onVisibility = () => {
      hidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);

    const drawFrame = (now: number) => {
      const t = (now - startTime) * 0.001;
      const dark = themeRef.current === 'dark';

      // Smooth pointer inertia
      pointer.x += (pointer.tx - pointer.x) * 0.045;
      pointer.y += (pointer.ty - pointer.y) * 0.045;

      // 1. Rich atmospheric base gradient
      const base = ctx.createLinearGradient(0, 0, width, height);
      if (dark) {
        base.addColorStop(0, '#14100b');
        base.addColorStop(0.45, '#080807');
        base.addColorStop(1, '#15100a');
      } else {
        base.addColorStop(0, '#faf8f4');
        base.addColorStop(0.5, '#f0ece3');
        base.addColorStop(1, '#e6e0d4');
      }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, width, height);

      // 2. Luminous drifting architectural light pools (warm brass, pine, copper horizon)
      const orb1X = width * (0.26 + Math.sin(t * 0.17) * 0.10) + (pointer.x - width * 0.5) * 0.05;
      const orb1Y = height * (0.18 + Math.cos(t * 0.13) * 0.07) + (pointer.y - height * 0.5) * 0.05;
      const g1 = ctx.createRadialGradient(orb1X, orb1Y, 0, orb1X, orb1Y, Math.max(width, height) * 0.62);
      if (dark) {
        g1.addColorStop(0, 'rgba(222, 178, 108, 0.30)');
        g1.addColorStop(0.38, 'rgba(176, 128, 66, 0.12)');
        g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        g1.addColorStop(0, 'rgba(212, 168, 92, 0.34)');
        g1.addColorStop(0.42, 'rgba(176, 130, 62, 0.14)');
        g1.addColorStop(1, 'rgba(240, 236, 227, 0)');
      }
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const orb2X = width * (0.84 + Math.cos(t * 0.14) * 0.08);
      const orb2Y = height * (0.78 + Math.sin(t * 0.16) * 0.08);
      const g2 = ctx.createRadialGradient(orb2X, orb2Y, 0, orb2X, orb2Y, Math.max(width, height) * 0.55);
      if (dark) {
        g2.addColorStop(0, 'rgba(82, 166, 138, 0.22)');
        g2.addColorStop(0.45, 'rgba(38, 92, 74, 0.09)');
        g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        g2.addColorStop(0, 'rgba(42, 132, 98, 0.20)');
        g2.addColorStop(0.45, 'rgba(32, 98, 72, 0.08)');
        g2.addColorStop(1, 'rgba(240, 236, 227, 0)');
      }
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Subtle warm copper horizon glow behind lower elevation
      const g3 = ctx.createRadialGradient(
        width * 0.5,
        height * 0.88,
        0,
        width * 0.5,
        height * 0.88,
        width * 0.65
      );
      if (dark) {
        g3.addColorStop(0, 'rgba(210, 152, 88, 0.16)');
        g3.addColorStop(0.55, 'rgba(130, 88, 48, 0.05)');
        g3.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        g3.addColorStop(0, 'rgba(182, 130, 62, 0.18)');
        g3.addColorStop(0.55, 'rgba(148, 102, 48, 0.06)');
        g3.addColorStop(1, 'rgba(240, 236, 227, 0)');
      }
      ctx.fillStyle = g3;
      ctx.fillRect(0, 0, width, height);

      // 2b. Subtle architectural 3D perspective horizon plane (digital-twin CAD ground)
      const horizonY = height * (isMobile ? 0.68 : 0.60);
      const vpX = width * 0.5 + (pointer.x / width - 0.5) * (isMobile ? 0 : 40);
      ctx.save();
      const perspLines = isMobile ? 8 : 14;
      for (let k = -perspLines; k <= perspLines; k++) {
        const bx = width * 0.5 + k * (width / (isMobile ? 8 : 12));
        const pGrad = ctx.createLinearGradient(vpX, horizonY, bx, height);
        const edgeFade = 1 - Math.abs(k) / (perspLines + 1);
        const a = (dark ? 0.09 : 0.12) * edgeFade;
        pGrad.addColorStop(0, 'rgba(201, 169, 116, 0)');
        pGrad.addColorStop(0.35, dark ? `rgba(212, 174, 110, ${a.toFixed(3)})` : `rgba(18, 18, 16, ${a.toFixed(3)})`);
        pGrad.addColorStop(1, dark ? `rgba(212, 174, 110, ${(a * 1.4).toFixed(3)})` : `rgba(143, 107, 48, ${(a * 1.35).toFixed(3)})`);
        ctx.beginPath();
        ctx.moveTo(vpX, horizonY);
        ctx.lineTo(bx, height);
        ctx.strokeStyle = pGrad;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      // Stationary architectural depth lines (no scrolling drift)
      const hCount = isMobile ? 5 : 8;
      for (let r = 1; r <= hCount; r++) {
        const u = r / (hCount + 0.5);
        const p = u * u;
        const ly = horizonY + p * (height - horizonY);
        const alpha = (dark ? 0.11 : 0.12) * Math.sin(u * Math.PI);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(width, ly);
        ctx.strokeStyle = dark
          ? `rgba(212, 174, 110, ${alpha.toFixed(3)})`
          : `rgba(143, 107, 48, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      ctx.restore();

      // 3. Sculpted 3D-inspired architectural elevation contour ribbons (stationary, reacts gently to pointer)
      const ribbonCount = isMobile ? 12 : 19;
      const stepX = isMobile ? 18 : 22;
      const pxShift = (pointer.x / width - 0.5) * (isMobile ? 0 : 28);
      const pyShift = (pointer.y / height - 0.5) * (isMobile ? 0 : 20);

      for (let i = 0; i < ribbonCount; i++) {
        const ratio = i / (ribbonCount - 1);
        const yBase = height * (isMobile ? 0.30 + ratio * 0.66 : 0.22 + ratio * 0.74);
        const amp = (isMobile ? 22 : 40) + ratio * (isMobile ? 24 : 48);
        const crest = Math.sin(t * 0.4 + i * 0.42) * 0.5 + 0.5;
        const isIndex = i % 4 === 0;

        ctx.beginPath();
        for (let x = -stepX; x <= width + stepX; x += stepX) {
          const nx = x / width;
          const wave1 = Math.sin(nx * 4.4 + i * 0.28) * amp * 0.58;
          const wave2 = Math.cos(nx * 2.3 + i * 0.52) * amp * 0.42;
          const ripple = Math.sin(nx * 9.0 - i * 0.18) * (isMobile ? 5 : 9);
          const tilt = (nx - 0.5) * (ratio - 0.5) * (isMobile ? 52 : 104);
          const y = yBase + wave1 + wave2 + ripple + tilt + pyShift * (ratio - 0.3);
          if (x === -stepX) {
            ctx.moveTo(x + pxShift * ratio, y);
          } else {
            ctx.lineTo(x + pxShift * ratio, y);
          }
        }

        // Subtle volumetric atmospheric shading on major ridge contours
        if (isIndex) {
          ctx.save();
          ctx.lineTo(width + stepX, height + 20);
          ctx.lineTo(-stepX, height + 20);
          ctx.closePath();
          const ridgeFill = ctx.createLinearGradient(0, yBase - amp, 0, Math.min(height, yBase + 150));
          if (dark) {
            ridgeFill.addColorStop(0, `rgba(218, 179, 114, ${(0.035 + ratio * 0.035).toFixed(3)})`);
            ridgeFill.addColorStop(1, 'rgba(0, 0, 0, 0)');
          } else {
            ridgeFill.addColorStop(0, `rgba(143, 107, 48, ${(0.055 + ratio * 0.045).toFixed(3)})`);
            ridgeFill.addColorStop(1, 'rgba(240, 236, 227, 0)');
          }
          ctx.fillStyle = ridgeFill;
          ctx.fill();
          ctx.restore();
        }

        // Re-stroke luminous contour hairline
        ctx.beginPath();
        for (let x = -stepX; x <= width + stepX; x += stepX) {
          const nx = x / width;
          const wave1 = Math.sin(nx * 4.4 + i * 0.28) * amp * 0.58;
          const wave2 = Math.cos(nx * 2.3 + i * 0.52) * amp * 0.42;
          const ripple = Math.sin(nx * 9.0 - i * 0.18) * (isMobile ? 5 : 9);
          const tilt = (nx - 0.5) * (ratio - 0.5) * (isMobile ? 52 : 104);
          const y = yBase + wave1 + wave2 + ripple + tilt + pyShift * (ratio - 0.3);
          if (x === -stepX) {
            ctx.moveTo(x + pxShift * ratio, y);
          } else {
            ctx.lineTo(x + pxShift * ratio, y);
          }
        }

        const strokeGrad = ctx.createLinearGradient(0, yBase - amp, width, yBase + amp);
        if (dark) {
          const baseA = isIndex ? 0.22 + ratio * 0.20 : 0.095 + ratio * 0.16;
          const a = (baseA + crest * 0.05).toFixed(3);
          strokeGrad.addColorStop(0, `rgba(222, 182, 114, ${(parseFloat(a) * 0.18).toFixed(3)})`);
          strokeGrad.addColorStop(0.28, `rgba(222, 182, 114, ${a})`);
          strokeGrad.addColorStop(0.58, `rgba(248, 242, 228, ${(parseFloat(a) * 0.92).toFixed(3)})`);
          strokeGrad.addColorStop(0.84, `rgba(98, 186, 154, ${(parseFloat(a) * 0.72).toFixed(3)})`);
          strokeGrad.addColorStop(1, 'rgba(222, 182, 114, 0.02)');
        } else {
          const baseA = isIndex ? 0.28 + ratio * 0.22 : 0.13 + ratio * 0.16;
          const a = (baseA + crest * 0.06).toFixed(3);
          strokeGrad.addColorStop(0, `rgba(143, 107, 48, ${(parseFloat(a) * 0.24).toFixed(3)})`);
          strokeGrad.addColorStop(0.28, `rgba(143, 107, 48, ${a})`);
          strokeGrad.addColorStop(0.58, `rgba(24, 24, 22, ${(parseFloat(a) * 0.78).toFixed(3)})`);
          strokeGrad.addColorStop(0.84, `rgba(27, 127, 90, ${(parseFloat(a) * 0.68).toFixed(3)})`);
          strokeGrad.addColorStop(1, 'rgba(143, 107, 48, 0.03)');
        }
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = isIndex ? 1.6 : 0.9;
        ctx.stroke();
      }

      // 4. Floating space-frame truss nodes & interactive cursor halo (no sweeping/scrolling scanlines)
      if (!isMobile && pointer.active) {
        const cursorHalo = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 220);
        cursorHalo.addColorStop(0, dark ? 'rgba(226, 186, 118, 0.14)' : 'rgba(158, 124, 71, 0.12)');
        cursorHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cursorHalo;
        ctx.fillRect(pointer.x - 220, pointer.y - 220, 440, 440);
      }

      const maxLink = isMobile ? 115 : 175;
      for (const n of nodes) {
        if (!prefersReduced) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < -20) n.x = width + 20;
          if (n.x > width + 20) n.x = -20;
          if (n.y < -20) n.y = height * 0.92;
          if (n.y > height * 0.92) n.y = -20;
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxLink) {
            const alpha = (1 - dist / maxLink) * (dark ? 0.28 : 0.22);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = dark
              ? `rgba(226, 186, 118, ${alpha.toFixed(3)})`
              : `rgba(19, 41, 37, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        // Interactive cursor truss highlight on desktop
        if (!isMobile && pointer.active) {
          const pd = Math.hypot(a.x - pointer.x, a.y - pointer.y);
          if (pd < 220) {
            const alpha = (1 - pd / 220) * (dark ? 0.56 : 0.44);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = dark
              ? `rgba(244, 210, 146, ${alpha.toFixed(3)})`
              : `rgba(158, 124, 71, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.stroke();
          }
        }

        const pulse = 0.6 + 0.4 * Math.sin(t * 1.5 + a.phase);
        // Subtle luminous halo on larger vertex anchors
        if (i % 4 === 0) {
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r * 3.4, 0, Math.PI * 2);
          ctx.strokeStyle = dark
            ? `rgba(228, 194, 132, ${(0.14 + pulse * 0.16).toFixed(3)})`
            : `rgba(158, 124, 71, ${(0.14 + pulse * 0.14).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r + 0.35, 0, Math.PI * 2);
        ctx.fillStyle = dark
          ? `rgba(244, 214, 152, ${(0.38 + pulse * 0.44).toFixed(3)})`
          : `rgba(158, 124, 71, ${(0.36 + pulse * 0.36).toFixed(3)})`;
        ctx.fill();
      }

      // 6. Interactive survey sonar ripples triggered by taps & card presses
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (rp.maxR - rp.r) * 0.045 + 1.2;
        rp.alpha *= 0.955;
        if (rp.alpha < 0.01 || rp.r >= rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = dark
          ? `rgba(224, 186, 120, ${rp.alpha.toFixed(3)})`
          : `rgba(158, 124, 71, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, Math.max(0, rp.r * 0.65), 0, Math.PI * 2);
        ctx.strokeStyle = dark
          ? `rgba(245, 240, 228, ${(rp.alpha * 0.35).toFixed(3)})`
          : `rgba(19, 41, 37, ${(rp.alpha * 0.28).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    };

    const tick = (now: number) => {
      if (!hidden) drawFrame(now);
      rafId = requestAnimationFrame(tick);
    };

    drawFrame(performance.now());
    if (!prefersReduced) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onGlobalClick);
      window.removeEventListener('vt:pulse', onPulseEvent);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
};
