/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Frag */
import React from 'react';

// Bind JSX creation & hooks directly to the host UMD React 18 instance when present
// so elements always match UMD ReactDOM 18.2.0 (Symbol.for('react.element')).
const HostReact: typeof React =
  (typeof window !== 'undefined' && (window as any).React) || React;
const h = HostReact.createElement;
const Frag = HostReact.Fragment;
const { useState, useEffect, useRef, useCallback } = HostReact;

// Dynamically load Three.js r128 from CDN without bare ESM import conflicts
const THREE_CDN_URL =
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

let threePromise: Promise<any> | null = null;
function loadThreeJs(): Promise<any> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if ((window as any).THREE) return Promise.resolve((window as any).THREE);
  if (threePromise) return threePromise;

  threePromise = new Promise((resolve) => {
    const existing = document.querySelector(
      `script[src="${THREE_CDN_URL}"]`
    ) as HTMLScriptElement | null;

    if (existing) {
      existing.addEventListener('load', () => resolve((window as any).THREE || null));
      existing.addEventListener('error', () => resolve(null));
      return;
    }

    const script = document.createElement('script');
    script.src = THREE_CDN_URL;
    script.async = true;
    script.onload = () => resolve((window as any).THREE || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return threePromise;
}

// ============================================================================
// TYPES & INTERFACES FOR THE SINGLE-PAGE 3D / 4D JOURNEY
// ============================================================================

type JourneyPhase = 'gate' | 'journey' | 'finale';

interface StoryCaptionCue {
  startProgress: number;
  endProgress: number;
  chapter: string;
  line: string;
}

// ============================================================================
// HELPER: Read Recipient Name from URL (?name=..., ?to=..., #name=...) or "Minnu"
// ============================================================================

function getRecipientNameFromUrl(): string {
  if (typeof window === 'undefined') return 'Minnu';
  try {
    const params = new URLSearchParams(window.location.search);
    const rawQuery =
      params.get('name') || params.get('to') || params.get('person');
    if (rawQuery && rawQuery.trim().length > 0) {
      return rawQuery.trim().slice(0, 36);
    }

    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      if (hash.includes('=')) {
        const hashParams = new URLSearchParams(hash);
        const fromHash =
          hashParams.get('name') ||
          hashParams.get('to') ||
          hashParams.get('person');
        if (fromHash && fromHash.trim().length > 0) {
          return fromHash.trim().slice(0, 36);
        }
      } else {
        const decoded = decodeURIComponent(hash).trim();
        if (decoded.length > 0 && !decoded.startsWith('/')) {
          return decoded.slice(0, 36);
        }
      }
    }
  } catch {
    // Fallback safely to Minnu
  }
  return 'Minnu';
}

// ============================================================================
// INLINE SVG UI ICONS (Zero External Icon Runtime Dependencies)
// ============================================================================

interface IconProps {
  className?: string;
  fill?: string;
}

const Sparkles: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
    <path d="M19 3v4M21 5h-4M5 17v4M7 19H3" />
  </svg>
);

const Star: React.FC<IconProps> = ({ className = 'w-4 h-4', fill = 'none' }) => (
  <svg
    viewBox="0 0 24 24"
    fill={fill}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const ArrowRight: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

const RotateCcw: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

const Volume2: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

const VolumeX: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="22" y1="9" x2="16" y2="15" />
    <line x1="16" y1="9" x2="22" y2="15" />
  </svg>
);

// ============================================================================
// 3D / 4D SPACE STORY TIMELINE CONFIGURATION (22.5-Second Continuous 3D Flight)
// ============================================================================

const JOURNEY_DURATION_MS = 22500; // 22.5 seconds of continuous 3D & 4D camera flight

const STORY_CAPTIONS: StoryCaptionCue[] = [
  {
    startProgress: 0.01,
    endProgress: 0.22,
    chapter: 'Chapter I • New Year’s Eve in 3D Space',
    line: 'Once upon the final night of the year, a wishing star awoke deep in the winter woods...',
  },
  {
    startProgress: 0.24,
    endProgress: 0.45,
    chapter: 'Chapter II • The Midnight Clocktower',
    line: 'It soared around the grand clocktower spire as golden chrono-rings aligned toward midnight...',
  },
  {
    startProgress: 0.47,
    endProgress: 0.71,
    chapter: 'Chapter III • The 4D Time Portal',
    line: 'Rising past glowing sky lanterns, it dove through a fourth-dimensional portal between years...',
  },
  {
    startProgress: 0.73,
    endProgress: 0.95,
    chapter: 'Chapter IV • Beyond the Moon & Aurora',
    line: 'Sweeping past the crescent moon and cosmic aurora toward the Wishing Sanctuary...',
  },
];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// ============================================================================
// PROCEDURAL WEB AUDIO SYNTHESIZER (Star Music-Box, Clock Bell, 4D Portal & Fireworks)
// ============================================================================

class MidnightAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientNodes: Array<OscillatorNode | GainNode> = [];
  private melodyTimer: number | null = null;
  private melodyStep = 0;
  private ambientStarted = false;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.68;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public startAmbient(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.ambientStarted) return;
    try {
      this.ambientStarted = true;
      // Warm celesta/pad drone
      const padFreqs = [130.81, 196.0, 261.63, 329.63];
      padFreqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;

        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.02 / (idx + 1),
          ctx.currentTime + 2.0
        );

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start();
        this.ambientNodes.push(osc, gain);
      });

      // Gentle enchanting starlight music-box melody loop
      const musicBoxNotes = [
        523.25, 659.25, 783.99, 987.77, 1046.5, 783.99, 659.25, 587.33,
        523.25, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 392.0,
      ];
      if (this.melodyTimer !== null) window.clearInterval(this.melodyTimer);
      this.melodyTimer = window.setInterval(() => {
        if (this.muted) return;
        const note = musicBoxNotes[this.melodyStep % musicBoxNotes.length];
        this.melodyStep += 1;
        this.playMusicBoxNote(note, 0.055);
      }, 680);
    } catch {
      // Ignore Web Audio restrictions
    }
  }

  private playMusicBoxNote(freq: number, peakGain = 0.07): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 2, now);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.18, now);

      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 1.15);

      osc.connect(gain);
      harmonic.connect(hGain);
      hGain.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + 1.2);
      harmonic.stop(now + 1.2);
    } catch {
      // Ignore audio errors
    }
  }

  public playChime(step = 0): void {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const freq = pentatonic[Math.abs(step) % pentatonic.length];
    this.playMusicBoxNote(freq, 0.11);
  }

  public playMidnightBell(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const partials = [261.63, 523.25, 783.99, 1046.5];
      partials.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.14 / (i + 1), now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 2.2);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 2.25);
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playPortalWhoosh(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      // Ethereal 4D harmonic frequency sweep + filtered shimmer
      const freqs = [220, 330, 440, 660];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.75, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + 0.85);
        osc.frequency.exponentialRampToValueAtTime(f * 1.1, now + 1.6);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.055 / (idx + 1), now + 0.45);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.65);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 1.7);
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playGrandRevealChord(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((freq, idx) => {
        const start = ctx.currentTime + idx * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.4);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(start);
        osc.stop(start + 1.45);
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playFireworkBurst(withWhistle = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const boomOffset = withWhistle ? 0.22 : 0;

      if (withWhistle) {
        const whistle = ctx.createOscillator();
        const wGain = ctx.createGain();
        whistle.type = 'sine';
        whistle.frequency.setValueAtTime(380, now);
        whistle.frequency.exponentialRampToValueAtTime(1320, now + 0.21);

        wGain.gain.setValueAtTime(0.001, now);
        wGain.gain.exponentialRampToValueAtTime(0.055, now + 0.04);
        wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        whistle.connect(wGain);
        wGain.connect(this.masterGain);
        whistle.start(now);
        whistle.stop(now + 0.23);
      }

      const tBoom = now + boomOffset;

      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(148, tBoom);
      subOsc.frequency.exponentialRampToValueAtTime(36, tBoom + 0.44);

      subGain.gain.setValueAtTime(0.001, tBoom);
      subGain.gain.exponentialRampToValueAtTime(0.34, tBoom + 0.015);
      subGain.gain.exponentialRampToValueAtTime(0.001, tBoom + 0.48);

      subOsc.connect(subGain);
      subGain.connect(this.masterGain);
      subOsc.start(tBoom);
      subOsc.stop(tBoom + 0.5);

      const bufferSize = Math.floor(ctx.sampleRate * 0.55);
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.pow(1 - i / bufferSize, 1.8);
        const crackleSpike = Math.random() > 0.962 ? 1.85 : 0.55;
        output[i] = (Math.random() * 2 - 1) * env * crackleSpike;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1180, tBoom);
      filter.frequency.exponentialRampToValueAtTime(420, tBoom + 0.5);
      filter.Q.value = 0.85;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.25, tBoom);
      nGain.gain.exponentialRampToValueAtTime(0.001, tBoom + 0.54);

      whiteNoise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      whiteNoise.start(tBoom);
      whiteNoise.stop(tBoom + 0.55);
    } catch {
      // Ignore audio errors
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    const ctx = this.ensureContext();
    if (!this.ambientStarted && !this.muted) {
      this.startAmbient();
    }
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.68,
        ctx.currentTime,
        0.06
      );
    }
    return this.muted;
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public dispose(): void {
    if (this.melodyTimer !== null) {
      window.clearInterval(this.melodyTimer);
      this.melodyTimer = null;
    }
    this.ambientNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof node.stop === 'function') {
          node.stop();
        }
        node.disconnect();
      } catch {
        // Ignore cleanup error
      }
    });
    this.ambientNodes = [];
    this.ambientStarted = false;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

const audioSynth = new MidnightAudioSynth();

// ============================================================================
// FAULT-TOLERANT ERROR BOUNDARY
// ============================================================================

interface BoundaryProps {
  children?: React.ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends HostReact.Component<BoundaryProps, BoundaryState> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#040714] text-[#f8fafc] px-6 text-center">
          <h2 className="font-serif text-3xl text-[#f5d78e] mb-3">
            A Midnight New Year Journey
          </h2>
          <p className="text-sm text-[#cbd5e1] mb-6 max-w-sm">
            Tap below to restart the celebration journey.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="px-6 py-2.5 rounded-full bg-[#f5d78e] text-[#040714] font-semibold text-sm"
          >
            Restart Story
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// UNIFIED 3D & 4D SPACE ENGINE (Three.js 3D Flight + 4D Hypercubes + 3D Moon + 3D Fireworks)
// ============================================================================

// Helper: Generate soft radial bloom/glow texture procedurally (zero external assets)
function createSoftGlowTexture(THREE: any, innerColor = '#ffffff', midColor = 'rgba(245, 215, 142, 0.55)'): any {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      1,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.25, midColor);
    grad.addColorStop(0.62, 'rgba(245, 215, 142, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Helper: Generate realistic equirectangular lunar crater & mare surface + bump map
function createRealisticMoonTextures(THREE: any): { colorMap: any; bumpMap: any } {
  const w = 512;
  const h = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    // Base warm silver-ivory lunar regolith
    const baseGrad = cCtx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, '#e8e6df');
    baseGrad.addColorStop(0.5, '#f5f2e8');
    baseGrad.addColorStop(1, '#dedbd2');
    cCtx.fillStyle = baseGrad;
    cCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, w, h);

    // Subtle regolith grain
    for (let i = 0; i < 2400; i++) {
      const gx = Math.random() * w;
      const gy = Math.random() * h;
      const shade = 200 + Math.floor(Math.random() * 48);
      cCtx.fillStyle = `rgba(${shade}, ${shade - 3}, ${shade - 10}, 0.22)`;
      cCtx.fillRect(gx, gy, 2, 2);
    }

    // Lunar Maria (darker basaltic plains like Sea of Tranquility)
    const maria = [
      { x: w * 0.36, y: h * 0.42, r: 54 },
      { x: w * 0.48, y: h * 0.52, r: 46 },
      { x: w * 0.27, y: h * 0.54, r: 38 },
      { x: w * 0.65, y: h * 0.38, r: 42 },
      { x: w * 0.76, y: h * 0.58, r: 32 },
    ];
    maria.forEach((m) => {
      const mg = cCtx.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.r);
      mg.addColorStop(0, 'rgba(138, 142, 152, 0.55)');
      mg.addColorStop(0.65, 'rgba(155, 158, 166, 0.32)');
      mg.addColorStop(1, 'rgba(200, 200, 200, 0)');
      cCtx.fillStyle = mg;
      cCtx.beginPath();
      cCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      cCtx.fill();
    });

    // Multi-scale impact craters with bright ejecta rims and recessed centers
    for (let i = 0; i < 95; i++) {
      const cx = Math.random() * w;
      const cy = 18 + Math.random() * (h - 36);
      const cr = 2.5 + Math.pow(Math.random(), 2.2) * 18;

      // Color crater floor & bright rim
      const cg = cCtx.createRadialGradient(cx - cr * 0.15, cy - cr * 0.15, cr * 0.1, cx, cy, cr);
      cg.addColorStop(0, 'rgba(150, 152, 160, 0.48)');
      cg.addColorStop(0.75, 'rgba(175, 176, 182, 0.35)');
      cg.addColorStop(0.92, 'rgba(255, 253, 245, 0.6)');
      cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      cCtx.fillStyle = cg;
      cCtx.beginPath();
      cCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      cCtx.fill();

      // Bump map depression & raised rim
      const bg = bCtx.createRadialGradient(cx, cy, cr * 0.1, cx, cy, cr);
      bg.addColorStop(0, '#383838');
      bg.addColorStop(0.74, '#585858');
      bg.addColorStop(0.92, '#d8d8d8');
      bg.addColorStop(1, '#808080');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  colorMap.needsUpdate = true;
  bumpMap.needsUpdate = true;
  return { colorMap, bumpMap };
}

// 4D Tesseract (Hypercube) Geometry Helpers: 16 vertices in (x, y, z, w) & 32 hyper-edges
interface Vec4 {
  x: number;
  y: number;
  z: number;
  w: number;
}

function buildTesseract4D(): { vertices: Vec4[]; edges: Array<[number, number]> } {
  const vertices: Vec4[] = [];
  for (let i = 0; i < 16; i++) {
    vertices.push({
      x: i & 1 ? 1 : -1,
      y: i & 2 ? 1 : -1,
      z: i & 4 ? 1 : -1,
      w: i & 8 ? 1 : -1,
    });
  }
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const neighbor = i ^ (1 << bit);
      if (i < neighbor) {
        edges.push([i, neighbor]);
      }
    }
  }
  return { vertices, edges };
}

function project4DVertexTo3D(
  v: Vec4,
  angleXW: number,
  angleYW: number,
  angleZW: number,
  angleXY: number,
  scale: number
): { x: number; y: number; z: number; wFactor: number } {
  let { x, y, z, w } = v;

  // Rotate in XY 3D plane
  const cXY = Math.cos(angleXY);
  const sXY = Math.sin(angleXY);
  const nx1 = x * cXY - y * sXY;
  const ny1 = x * sXY + y * cXY;
  x = nx1;
  y = ny1;

  // Rotate in XW 4th-dimensional plane
  const cXW = Math.cos(angleXW);
  const sXW = Math.sin(angleXW);
  const nx2 = x * cXW - w * sXW;
  const nw1 = x * sXW + w * cXW;
  x = nx2;
  w = nw1;

  // Rotate in YW 4th-dimensional plane
  const cYW = Math.cos(angleYW);
  const sYW = Math.sin(angleYW);
  const ny2 = y * cYW - w * sYW;
  const nw2 = y * sYW + w * cYW;
  y = ny2;
  w = nw2;

  // Rotate in ZW 4th-dimensional plane
  const cZW = Math.cos(angleZW);
  const sZW = Math.sin(angleZW);
  const nz2 = z * cZW - w * sZW;
  const nw3 = z * sZW + w * cZW;
  z = nz2;
  w = nw3;

  // Stereographic perspective projection from 4D hyperspace into 3D space
  const distance4D = 2.65;
  const wFactor = 1 / (distance4D - w);
  return {
    x: x * wFactor * scale,
    y: y * wFactor * scale,
    z: z * wFactor * scale,
    wFactor,
  };
}

interface ThreeFireworkRocket {
  mesh: any;
  vel: any;
  targetY: number;
  colorHex: number;
  trailHistory: Array<{ x: number; y: number; z: number }>;
  trailLine: any;
}

interface ThreeFireworkExplosion {
  points: any;
  velocities: Float32Array;
  ringMesh: any | null;
  flashLight: any | null;
  age: number;
  maxAge: number;
}

interface ThreeLanternItem {
  group: any;
  flameSprite: any;
  bodyMat: any;
  basePos: { x: number; y: number; z: number };
  lit: boolean;
  riseOffset: number;
  phase: number;
}

const ThreeDFourDStarlightScene: React.FC<{
  phase: JourneyPhase;
  onActiveCaptionChange: (cue: StoryCaptionCue | null) => void;
  onProgressPercentChange: (pct: number) => void;
  onJourneyLanded: () => void;
}> = ({
  phase,
  onActiveCaptionChange,
  onProgressPercentChange,
  onJourneyLanded,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<JourneyPhase>(phase);
  const journeyStartRef = useRef<number>(0);
  const landedTriggeredRef = useRef<boolean>(false);
  const bellPlayedRef = useRef<boolean>(false);
  const portalPlayedRef = useRef<boolean>(false);
  const lastCaptionIdxRef = useRef<number>(-2);
  const lastPctRef = useRef<number>(-1);

  useEffect(() => {
    phaseRef.current = phase;
    if (phase === 'journey') {
      journeyStartRef.current = performance.now();
      landedTriggeredRef.current = false;
      bellPlayedRef.current = false;
      portalPlayedRef.current = false;
    } else if (phase === 'gate') {
      landedTriggeredRef.current = false;
      bellPlayedRef.current = false;
      portalPlayedRef.current = false;
    }
  }, [phase]);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let cleanupScene: (() => void) | null = null;

    loadThreeJs().then((THREE) => {
      if (cancelled || !mountRef.current || !THREE) return;

      const container = mountRef.current;
      const isMobile = window.innerWidth < 768;

      // 1. Setup 3D Scene, Fog & Perspective Camera
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x040716, 0.0042);

      const camera = new THREE.PerspectiveCamera(
        isMobile ? 64 : 56,
        window.innerWidth / Math.max(1, window.innerHeight),
        0.1,
        750
      );
      camera.position.set(0, 7, 132);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Shared Procedural Textures
      const glowTex = createSoftGlowTexture(THREE);
      const blueGlowTex = createSoftGlowTexture(
        THREE,
        '#e0f2fe',
        'rgba(56, 189, 248, 0.5)'
      );
      const { colorMap: moonColorMap, bumpMap: moonBumpMap } =
        createRealisticMoonTextures(THREE);

      // 2. Scene Lighting (Subtle earthshine ambient + angled Lunar Directional Sunlight + Star PointLight)
      const ambientLight = new THREE.AmbientLight(0x18254c, 0.55);
      scene.add(ambientLight);

      const hemiLight = new THREE.HemisphereLight(0x3b5998, 0x050816, 0.48);
      scene.add(hemiLight);

      // Dedicated Sun-angle Directional Light creating a crisp, realistic 3D Lunar Crescent/Gibbous Phase!
      const lunarSunLight = new THREE.DirectionalLight(0xfff7e0, 2.35);
      lunarSunLight.position.set(-140, 88, -110);
      scene.add(lunarSunLight);

      // ======================================================================
      // 3. 3D SPLINE FLIGHT PATH across 5 Realms in Deep (X, Y, Z) Space
      // ======================================================================
      const flightCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 4.5, 112),     // Start: 3D Whispering Winter Woods
          new THREE.Vector3(-14, 7.5, 68),    // Swoop past glowing 3D Forest Cottage
          new THREE.Vector3(15, 14, 14),      // Circle the 3D Grand Midnight Clocktower
          new THREE.Vector3(-11, 13, -44),    // Glide over 3D Arch Bridge & Sky Lanterns
          new THREE.Vector3(0, 25, -108),     // Dive right through the 4D Tesseract Time-Portal!
          new THREE.Vector3(-18, 41, -172),   // Soar past the Realistic 3D Moon & 3D Aurora Waves
          new THREE.Vector3(9, 46, -222),     // Banking climb through floating crystal spires
          new THREE.Vector3(0, 42.6, -262),   // Final Landing: Heart of the 3D Wishing Sanctuary!
        ],
        false,
        'catmullrom',
        0.5
      );

      // ======================================================================
      // 4. DEEP 3D COSMOS: 2,000 Volumetric Stars + 4D Hyper-Warp Star Streaks
      // ======================================================================
      // Glowing Golden Waypoint Rings along the flight path
      const waypointRingMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
      });
      [0.18, 0.36, 0.58, 0.78].forEach((wt) => {
        const pt = flightCurve.getPointAt(wt);
        const tangent = flightCurve.getTangentAt(wt);
        const wRing = new THREE.Mesh(
          new THREE.TorusGeometry(4.2, 0.09, 10, 48),
          waypointRingMat
        );
        wRing.position.copy(pt);
        wRing.lookAt(pt.clone().add(tangent));
        scene.add(wRing);
      });
      const starCount = isMobile ? 1200 : 2200;
      const starGeo = new THREE.BufferGeometry();
      const starPos = new Float32Array(starCount * 3);
      const starColors = new Float32Array(starCount * 3);
      const starPalette = [
        new THREE.Color(0xfffbeb),
        new THREE.Color(0xf5d78e),
        new THREE.Color(0xbae6fd),
        new THREE.Color(0xe9d5ff),
      ];

      for (let i = 0; i < starCount; i++) {
        // Cylinder/dome distribution all along the 3D flight corridor
        const r = 65 + Math.random() * 240;
        const theta = Math.random() * Math.PI * 2;
        starPos[i * 3] = Math.cos(theta) * r;
        starPos[i * 3 + 1] = (Math.random() - 0.25) * 240;
        starPos[i * 3 + 2] = 170 - Math.random() * 560;

        const col = starPalette[i % starPalette.length];
        starColors[i * 3] = col.r;
        starColors[i * 3 + 1] = col.g;
        starColors[i * 3 + 2] = col.b;
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

      const starMat = new THREE.PointsMaterial({
        size: isMobile ? 1.5 : 1.35,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const deepStars = new THREE.Points(starGeo, starMat);
      scene.add(deepStars);

      // 4D Relativistic Hyper-Warp Streaks (stretch dynamically when flying through the 4D Time Portal)
      const streakCount = isMobile ? 110 : 190;
      const streakGeo = new THREE.BufferGeometry();
      const streakPos = new Float32Array(streakCount * 6);
      const streakSeeds: Array<{ x: number; y: number; zOffset: number; speed: number }> = [];
      for (let i = 0; i < streakCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 7 + Math.random() * 38;
        streakSeeds.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          zOffset: (Math.random() - 0.5) * 140,
          speed: 0.7 + Math.random() * 1.1,
        });
      }
      streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
      const streakMat = new THREE.LineBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const warpStreaks = new THREE.LineSegments(streakGeo, streakMat);
      scene.add(warpStreaks);

      // ======================================================================
      // 5. REALISTIC 3D MOON (True 3D Sphere + Craters + Bump + Crescent Terminator + Corona)
      // ======================================================================
      const moonGroup = new THREE.Group();
      // Positioned grandly along the upper-left sky vista so it's visible during flight AND behind the Wishing Sanctuary!
      moonGroup.position.set(-54, 66, -295);

      const moonGeo = new THREE.SphereGeometry(16.5, 48, 48);
      const moonMat = new THREE.MeshStandardMaterial({
        map: moonColorMap,
        bumpMap: moonBumpMap,
        bumpScale: 0.38,
        roughness: 0.9,
        metalness: 0.04,
        emissive: new THREE.Color(0x0b132b), // Delicate realistic earthshine on the unlit hemisphere
        emissiveIntensity: 0.22,
      });
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonMesh.rotation.y = -0.6;
      moonGroup.add(moonMesh);

      // Soft Atmospheric Lunar Corona Halo (placed slightly behind sphere center so the dark side stays crisp!)
      const moonCoronaMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xfff3c4,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const moonCorona = new THREE.Sprite(moonCoronaMat);
      moonCorona.scale.set(76, 76, 1);
      moonCorona.position.set(-5, 3, -4);
      moonGroup.add(moonCorona);

      // Subtle Celestial Dust Ring around the Moon's orbital plane
      const moonOrbitGeo = new THREE.RingGeometry(23, 24.2, 64);
      const moonOrbitMat = new THREE.MeshBasicMaterial({
        color: 0xf5d78e,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const moonOrbitRing = new THREE.Mesh(moonOrbitGeo, moonOrbitMat);
      moonOrbitRing.rotation.set(1.18, 0.32, 0);
      moonGroup.add(moonOrbitRing);

      scene.add(moonGroup);

      // ======================================================================
      // 6. 4D SPACETIME WAVE GRID & 3D AURORA BOREALIS CURTAINS
      // ======================================================================
      // 4D Spacetime Particle Wave Carpet rippling in (x, y, z, t) underneath the journey
      const waveCols = isMobile ? 28 : 42;
      const waveRows = isMobile ? 44 : 68;
      const waveCount = waveCols * waveRows;
      const waveGeo = new THREE.BufferGeometry();
      const wavePositions = new Float32Array(waveCount * 3);
      for (let r = 0; r < waveRows; r++) {
        for (let c = 0; c < waveCols; c++) {
          const idx = (r * waveCols + c) * 3;
          wavePositions[idx] = (c - waveCols / 2) * 5.2;
          wavePositions[idx + 1] = -6;
          wavePositions[idx + 2] = 135 - r * 6.5;
        }
      }
      waveGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(wavePositions, 3)
      );
      const waveMat = new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.9,
        map: blueGlowTex,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spacetimeWave = new THREE.Points(waveGeo, waveMat);
      scene.add(spacetimeWave);

      // 3D Undulating Aurora Borealis Curtains in the High Cosmos
      const auroraRibbons: Array<{ mesh: any; baseX: number; baseY: number; baseZ: number; phase: number }> = [];
      const auroraColors = [0x34d399, 0x38bdf8, 0xa78bfa, 0xf5d78e];
      for (let a = 0; a < 4; a++) {
        const aGeo = new THREE.PlaneGeometry(150, 26, 44, 4);
        const aMat = new THREE.MeshBasicMaterial({
          color: auroraColors[a],
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const aMesh = new THREE.Mesh(aGeo, aMat);
        const bx = (a - 1.5) * 34;
        const by = 56 + a * 7;
        const bz = -155 - a * 38;
        aMesh.position.set(bx, by, bz);
        aMesh.rotation.y = (a % 2 === 0 ? 1 : -1) * 0.32;
        scene.add(aMesh);
        auroraRibbons.push({ mesh: aMesh, baseX: bx, baseY: by, baseZ: bz, phase: a * 1.4 });
      }

      // ======================================================================
      // 7. REALM 1: 3D WHISPERING WINTER WOODS & 3D Starlight COTTAGE (z: 120 -> 45)
      // ======================================================================
      const woodsGroup = new THREE.Group();
      const snowBarkMat = new THREE.MeshStandardMaterial({ color: 0x16203d, roughness: 0.9 });
      const pineNeedleMat = new THREE.MeshStandardMaterial({
        color: 0x102849,
        roughness: 0.75,
        metalness: 0.1,
      });
      const snowTipMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.5,
        emissive: 0x1e293b,
        emissiveIntensity: 0.25,
      });

      const create3DPineTree = (tx: number, ty: number, tz: number, scale: number) => {
        const tree = new THREE.Group();
        tree.position.set(tx, ty, tz);
        tree.scale.setScalar(scale);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.55, 2.6, 7),
          snowBarkMat
        );
        trunk.position.y = 1.3;
        tree.add(trunk);

        for (let tier = 0; tier < 3; tier++) {
          const r = 2.6 - tier * 0.62;
          const hCone = 3.6 - tier * 0.55;
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(r, hCone, 8),
            tier === 2 ? snowTipMat : pineNeedleMat
          );
          cone.position.y = 3.2 + tier * 2.1;
          tree.add(cone);
        }
        return tree;
      };

      for (let i = 0; i < 38; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tz = 122 - i * 2.3;
        const curveOffset = Math.sin(tz * 0.04) * 6;
        const tx = side * (7.5 + (i % 5) * 3.8) + curveOffset;
        const sc = 0.85 + (i % 4) * 0.28;
        woodsGroup.add(create3DPineTree(tx, -2.5, tz, sc));
      }

      // Helper to build a 3D Starlight Cottage with warm glowing windows
      const warmWindowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const cottageWallMat = new THREE.MeshStandardMaterial({
        color: 0x142147,
        roughness: 0.8,
      });
      const cottageRoofMat = new THREE.MeshStandardMaterial({
        color: 0x233872,
        roughness: 0.6,
      });

      const create3DCottage = (cx: number, cy: number, cz: number, rotY: number, scale = 1) => {
        const house = new THREE.Group();
        house.position.set(cx, cy, cz);
        house.rotation.y = rotY;
        house.scale.setScalar(scale);

        const body = new THREE.Mesh(new THREE.BoxGeometry(5, 3.8, 4.4), cottageWallMat);
        body.position.y = 1.9;
        house.add(body);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.2, 4), cottageRoofMat);
        roof.position.y = 5.4;
        roof.rotation.y = Math.PI / 4;
        house.add(roof);

        // Glowing 3D windows on front & sides
        const winGeo = new THREE.PlaneGeometry(0.95, 1.15);
        [-1.15, 1.15].forEach((wx) => {
          const wFront = new THREE.Mesh(winGeo, warmWindowMat);
          wFront.position.set(wx, 2.1, 2.24);
          house.add(wFront);

          const wBack = new THREE.Mesh(winGeo, warmWindowMat);
          wBack.position.set(wx, 2.1, -2.24);
          wBack.rotation.y = Math.PI;
          house.add(wBack);
        });

        return house;
      };

      // Glowing Forest Cottage at (-21, -2.5, 68)
      woodsGroup.add(create3DCottage(-21, -2.5, 68, 0.45, 1.25));
      scene.add(woodsGroup);

      // ======================================================================
      // 8. REALM 2: 3D GRAND MIDNIGHT CLOCKTOWER & ORBITING CHRONO-RINGS (z: 35 -> -15)
      // ======================================================================
      const villageGroup = new THREE.Group();
      villageGroup.add(create3DCottage(6, -2.5, 34, -0.35, 1.1));
      villageGroup.add(create3DCottage(28, -2.5, 25, -0.6, 1.15));
      villageGroup.add(create3DCottage(8, -2.5, -2, 0.25, 1.05));
      villageGroup.add(create3DCottage(27, -2.5, -8, -0.5, 1.15));

      // Towering 3D Gothic Clocktower at (25, -2.5, 10)
      const clockTower = new THREE.Group();
      clockTower.position.set(25, -2.5, 10);

      const goldTrimMat = new THREE.MeshStandardMaterial({
        color: 0xf5d78e,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        metalness: 0.75,
        roughness: 0.25,
      });

      const towerShaft = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 24, 6.8),
        cottageWallMat
      );
      towerShaft.position.y = 12;
      clockTower.add(towerShaft);

      const belfry = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 5.5, 7.6),
        cottageRoofMat
      );
      belfry.position.y = 25.5;
      clockTower.add(belfry);

      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(5.6, 13, 4),
        cottageRoofMat
      );
      spire.position.y = 34.7;
      spire.rotation.y = Math.PI / 4;
      clockTower.add(spire);

      // Illuminated 3D Clock Dial facing the flying camera (-X and +Z sides)
      const dialMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
      const dialRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.18, 12, 36),
        goldTrimMat
      );
      dialRing.position.set(-3.88, 25.5, 0);
      dialRing.rotation.y = -Math.PI / 2;
      clockTower.add(dialRing);

      const dialPlate = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 32),
        new THREE.MeshBasicMaterial({ color: 0x0b1536 })
      );
      dialPlate.position.set(-3.86, 25.5, 0);
      dialPlate.rotation.y = -Math.PI / 2;
      clockTower.add(dialPlate);

      // 12 Golden Hour Markers in 3D
      for (let hIdx = 0; hIdx < 12; hIdx++) {
        const ang = (Math.PI * 2 * hIdx) / 12;
        const tick = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.36, 0.12),
          dialMat
        );
        tick.position.set(
          -3.92,
          25.5 + Math.cos(ang) * 1.85,
          Math.sin(ang) * 1.85
        );
        clockTower.add(tick);
      }

      // Rotating 3D Golden Minute & Hour Hand Pivots
      const minuteHandPivot = new THREE.Group();
      minuteHandPivot.position.set(-3.96, 25.5, 0);
      const minuteHandMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 1.75, 0.16),
        dialMat
      );
      minuteHandMesh.position.y = 0.85;
      minuteHandPivot.add(minuteHandMesh);
      clockTower.add(minuteHandPivot);

      const hourHandPivot = new THREE.Group();
      hourHandPivot.position.set(-3.94, 25.5, 0);
      const hourHandMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 1.15, 0.2),
        goldTrimMat
      );
      hourHandMesh.position.y = 0.55;
      hourHandPivot.add(hourHandMesh);
      clockTower.add(hourHandPivot);

      // 3 Giant Orbiting 3D Celestial Chrono-Rings encircling the Clocktower!
      const towerChronoRings: any[] = [];
      [8.5, 11.2, 13.8].forEach((rad, rIdx) => {
        const cRing = new THREE.Mesh(
          new THREE.TorusGeometry(rad, 0.09, 10, 64),
          new THREE.MeshBasicMaterial({
            color: rIdx % 2 === 0 ? 0xf5d78e : 0x38bdf8,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
          })
        );
        cRing.position.y = 25.5;
        clockTower.add(cRing);
        towerChronoRings.push(cRing);
      });

      villageGroup.add(clockTower);
      scene.add(villageGroup);

      // ======================================================================
      // 9. REALM 3: 3D ARCHED CRYSTAL BRIDGE & 3D RISING SKY LANTERNS (z: -25 -> -80)
      // ======================================================================
      const bridgeGroup = new THREE.Group();
      bridgeGroup.position.set(-11, 4, -46);

      // 3D Arched Crystal Stone Span
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-18, -3, 6),
        new THREE.Vector3(-9, 2.2, 2),
        new THREE.Vector3(0, 4.2, 0),
        new THREE.Vector3(9, 2.2, -2),
        new THREE.Vector3(18, -3, -6),
      ]);
      const bridgeArchGeo = new THREE.TubeGeometry(archCurve, 32, 1.45, 8, false);
      const bridgeArchMat = new THREE.MeshStandardMaterial({
        color: 0x1e336b,
        emissive: 0x0f1d42,
        roughness: 0.4,
        metalness: 0.35,
      });
      bridgeGroup.add(new THREE.Mesh(bridgeArchGeo, bridgeArchMat));

      // Golden Bridge Parapet Rails
      const railGeo = new THREE.TubeGeometry(archCurve, 32, 0.14, 6, false);
      const railLeft = new THREE.Mesh(railGeo, goldTrimMat);
      railLeft.position.set(0, 1.5, 1.1);
      const railRight = new THREE.Mesh(railGeo, goldTrimMat);
      railRight.position.set(0, 1.5, -1.1);
      bridgeGroup.add(railLeft, railRight);
      scene.add(bridgeGroup);

      // 34 Floating 3D Sky Lanterns in 3D space that ignite & float upward as the Star Spirit passes!
      const lanterns3D: ThreeLanternItem[] = [];
      const lanternGeo = new THREE.CylinderGeometry(0.65, 0.48, 1.55, 10, 1, false);

      for (let i = 0; i < (isMobile ? 24 : 36); i++) {
        const lGroup = new THREE.Group();
        const lx = (Math.random() - 0.5) * 44 - 6;
        const ly = 5 + Math.random() * 24;
        const lz = -22 - i * 2.1;
        lGroup.position.set(lx, ly, lz);

        const bodyMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x0f172a,
          emissiveIntensity: 0.3,
          transparent: true,
          opacity: 0.88,
          roughness: 0.5,
        });
        const lMesh = new THREE.Mesh(lanternGeo, bodyMat);
        lGroup.add(lMesh);

        const flameMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const flameSprite = new THREE.Sprite(flameMat);
        flameSprite.scale.set(4.5, 4.5, 1);
        lGroup.add(flameSprite);

        scene.add(lGroup);
        lanterns3D.push({
          group: lGroup,
          flameSprite,
          bodyMat,
          basePos: { x: lx, y: ly, z: lz },
          lit: false,
          riseOffset: 0,
          phase: i * 0.8,
        });
      }

      // ======================================================================
      // 10. REALM 4: TRUE 4D TESSERACT (HYPERCUBE) WORMHOLE PORTAL! (Centered at 0, 25, -108)
      // ======================================================================
      const portalCenter = new THREE.Vector3(0, 25, -108);
      const portalGroup = new THREE.Group();
      portalGroup.position.copy(portalCenter);

      const tesseractData = buildTesseract4D();
      const tesseractEdgePos = new Float32Array(tesseractData.edges.length * 6);
      const tesseractGeo = new THREE.BufferGeometry();
      tesseractGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(tesseractEdgePos, 3)
      );

      const tesseractMat = new THREE.LineBasicMaterial({
        color: 0xf5d78e,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      });
      const tesseractLines = new THREE.LineSegments(tesseractGeo, tesseractMat);
      portalGroup.add(tesseractLines);

      // 16 Glowing 4D Hyper-Vertices on the Portal Tesseract
      const tesseractNodeSprites: any[] = [];
      for (let v = 0; v < 16; v++) {
        const spMat = new THREE.SpriteMaterial({
          map: v % 2 === 0 ? glowTex : blueGlowTex,
          color: v % 2 === 0 ? 0xfffbeb : 0x38bdf8,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(spMat);
        sp.scale.set(2.4, 2.4, 1);
        portalGroup.add(sp);
        tesseractNodeSprites.push(sp);
      }

      // Concentric 4D Wormhole Tunnel Rings leading into & out of the Tesseract
      const wormholeRings: any[] = [];
      for (let wIdx = 0; wIdx < 7; wIdx++) {
        const wRing = new THREE.Mesh(
          new THREE.TorusGeometry(13 + wIdx * 2.2, 0.09, 10, 64),
          new THREE.MeshBasicMaterial({
            color: wIdx % 2 === 0 ? 0x38bdf8 : 0xf5d78e,
            transparent: true,
            opacity: 0.36,
            blending: THREE.AdditiveBlending,
          })
        );
        wRing.position.z = (wIdx - 3) * 7.5;
        portalGroup.add(wRing);
        wormholeRings.push(wRing);
      }
      scene.add(portalGroup);

      // ======================================================================
      // 11. REALM 5: 3D CELESTIAL WISHING SANCTUARY TEMPLE ISLAND (0, 36, -262)
      // ======================================================================
      const sanctuaryPos = new THREE.Vector3(0, 36, -262);
      const sanctuaryGroup = new THREE.Group();
      sanctuaryGroup.position.copy(sanctuaryPos);

      // Floating Faceted Crystal Island Base
      const crystalIslandMat = new THREE.MeshStandardMaterial({
        color: 0x132552,
        emissive: 0x0b1736,
        roughness: 0.3,
        metalness: 0.45,
        flatShading: true,
      });
      const islandCone = new THREE.Mesh(
        new THREE.ConeGeometry(22, 18, 9),
        crystalIslandMat
      );
      islandCone.rotation.x = Math.PI;
      islandCone.position.y = -9;
      sanctuaryGroup.add(islandCone);

      // 3 Concentric Marble & Gold Circular Temple Steps
      const templeMarbleMat = new THREE.MeshStandardMaterial({
        color: 0x1e3269,
        roughness: 0.35,
        metalness: 0.3,
      });
      [18.5, 15.2, 12.2].forEach((rad, sIdx) => {
        const step = new THREE.Mesh(
          new THREE.CylinderGeometry(rad, rad + 0.5, 0.9, 36),
          templeMarbleMat
        );
        step.position.y = sIdx * 0.9 + 0.45;
        sanctuaryGroup.add(step);

        const goldRim = new THREE.Mesh(
          new THREE.TorusGeometry(rad, 0.08, 8, 48),
          goldTrimMat
        );
        goldRim.rotation.x = Math.PI / 2;
        goldRim.position.y = (sIdx + 1) * 0.9;
        sanctuaryGroup.add(goldRim);
      });

      const pavilionFloorY = 2.7;

      // Central Glowing Celestial Crystal Spire & Orbiting Golden Rings
      const spireMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.7,
        flatShading: true,
      });
      const crystalSpire = new THREE.Mesh(
        new THREE.OctahedronGeometry(3.2, 0),
        spireMat
      );
      crystalSpire.scale.set(0.75, 2.4, 0.75);
      crystalSpire.position.y = pavilionFloorY + 6.5;
      sanctuaryGroup.add(crystalSpire);

      [5.2, 7.0, 8.8].forEach((r, idx) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.11, 12, 64),
          goldTrimMat
        );
        ring.position.y = pavilionFloorY + 6.5;
        ring.rotation.x = Math.PI / 3 + idx * 0.45;
        ring.rotation.y = idx * 0.6;
        sanctuaryGroup.add(ring);
      });

      // 8 Classical Golden Columns in a 3D Circle supporting the Starlight Dome!
      const colRadius = 9.4;
      for (let c = 0; c < 8; c++) {
        const ang = (Math.PI * 2 * c) / 8;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.5, 9.2, 14),
          goldTrimMat
        );
        col.position.set(
          Math.cos(ang) * colRadius,
          pavilionFloorY + 4.6,
          Math.sin(ang) * colRadius
        );
        sanctuaryGroup.add(col);
      }

      // Upper Circular Architrave Ring & Filigree Starlight Ribbed Dome
      const architrave = new THREE.Mesh(
        new THREE.TorusGeometry(colRadius, 0.45, 12, 48),
        goldTrimMat
      );
      architrave.rotation.x = Math.PI / 2;
      architrave.position.y = pavilionFloorY + 9.2;
      sanctuaryGroup.add(architrave);

      for (let rib = 0; rib < 4; rib++) {
        const domeRib = new THREE.Mesh(
          new THREE.TorusGeometry(colRadius, 0.14, 10, 48, Math.PI),
          goldTrimMat
        );
        domeRib.position.y = pavilionFloorY + 9.2;
        domeRib.rotation.y = (Math.PI * rib) / 4;
        sanctuaryGroup.add(domeRib);
      }

      // Crown Finial Ring atop the 3D Dome
      const crownFinial = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshBasicMaterial({ color: 0xfffbeb })
      );
      crownFinial.position.y = pavilionFloorY + 9.2 + colRadius + 0.8;
      sanctuaryGroup.add(crownFinial);

      // New Year Detailing: Festooned Golden Bunting & Twinkling Star-Light Garlands between columns
      const garlandBulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
      const garlandBulbs: any[] = [];
      for (let c = 0; c < 8; c++) {
        const a1 = (Math.PI * 2 * c) / 8;
        const a2 = (Math.PI * 2 * (c + 1)) / 8;
        const p1 = new THREE.Vector3(
          Math.cos(a1) * colRadius,
          pavilionFloorY + 8.3,
          Math.sin(a1) * colRadius
        );
        const p2 = new THREE.Vector3(
          Math.cos(a2) * colRadius,
          pavilionFloorY + 8.3,
          Math.sin(a2) * colRadius
        );
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        mid.y -= 1.05;
        const swagCurve = new THREE.CatmullRomCurve3([p1, mid, p2]);
        const swagLine = new THREE.Mesh(
          new THREE.TubeGeometry(swagCurve, 14, 0.06, 6, false),
          goldTrimMat
        );
        sanctuaryGroup.add(swagLine);

        for (let b = 1; b <= 3; b++) {
          const pt = swagCurve.getPointAt(b / 4);
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 8, 8),
            garlandBulbMat
          );
          bulb.position.copy(pt);
          sanctuaryGroup.add(bulb);
          garlandBulbs.push(bulb);
        }
      }

      // New Year Detailing: Glowing 3D "2027" Emblem Banner hovering above the Sanctuary Architrave
      const yearCanvas = document.createElement('canvas');
      yearCanvas.width = 512;
      yearCanvas.height = 160;
      const yCtx = yearCanvas.getContext('2d');
      if (yCtx) {
        yCtx.clearRect(0, 0, yearCanvas.width, yearCanvas.height);
        yCtx.font = '700 98px "Cormorant Garamond", Georgia, serif';
        yCtx.textAlign = 'center';
        yCtx.textBaseline = 'middle';
        yCtx.shadowColor = 'rgba(245, 215, 142, 0.9)';
        yCtx.shadowBlur = 24;
        const yGrad = yCtx.createLinearGradient(0, 20, 0, 140);
        yGrad.addColorStop(0, '#ffffff');
        yGrad.addColorStop(0.5, '#fde68a');
        yGrad.addColorStop(1, '#d4af37');
        yCtx.fillStyle = yGrad;
        yCtx.fillText('✦ 2027 ✦', yearCanvas.width / 2, yearCanvas.height / 2);
      }
      const yearTex = new THREE.CanvasTexture(yearCanvas);
      yearTex.needsUpdate = true;
      const yearBannerSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: yearTex,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      yearBannerSprite.position.set(0, pavilionFloorY + 21.8, 0);
      yearBannerSprite.scale.set(17.5, 5.4, 1);
      sanctuaryGroup.add(yearBannerSprite);

      // Secondary Mini 4D Hyper-Crystal spinning inside the Sanctuary Pedestal
      const sanctuaryHyperPos = new Float32Array(tesseractData.edges.length * 6);
      const sanctuaryHyperGeo = new THREE.BufferGeometry();
      sanctuaryHyperGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(sanctuaryHyperPos, 3)
      );
      const sanctuaryHyperMat = new THREE.LineBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
      });
      const sanctuaryHypercube = new THREE.LineSegments(
        sanctuaryHyperGeo,
        sanctuaryHyperMat
      );
      sanctuaryHypercube.position.y = 6.6; // Exact landing height (36 + 6.6 = 42.6)!
      sanctuaryGroup.add(sanctuaryHypercube);

      // Orbiting Outer Celestial Sanctuary Halo Rings
      const sanctuaryOuterRing1 = new THREE.Mesh(
        new THREE.TorusGeometry(26, 0.12, 10, 72),
        new THREE.MeshBasicMaterial({
          color: 0xf5d78e,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
        })
      );
      sanctuaryOuterRing1.rotation.x = Math.PI / 2.2;
      sanctuaryGroup.add(sanctuaryOuterRing1);

      const sanctuaryOuterRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(30, 0.09, 10, 72),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.3,
          blending: THREE.AdditiveBlending,
        })
      );
      sanctuaryOuterRing2.rotation.x = Math.PI / 1.85;
      sanctuaryGroup.add(sanctuaryOuterRing2);

      // 4 Flanking 3D Golden Star-Blossom Trees around the Island Rim
      [-15.5, 15.5].forEach((bx) => {
        [-8, 8].forEach((bz) => {
          const bTree = new THREE.Group();
          bTree.position.set(bx, 1.2, bz);
          const bTrunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.38, 4.2, 7),
            goldTrimMat
          );
          bTrunk.position.y = 2.1;
          bTree.add(bTrunk);

          const blossomCrown = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowTex,
              color: 0xfde68a,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          blossomCrown.position.y = 4.8;
          blossomCrown.scale.set(6.5, 6.5, 1);
          bTree.add(blossomCrown);
          sanctuaryGroup.add(bTree);
        });
      });

      // Vertical Celestial Light Pillar & 3D Expanding Shockwave Torus (activated upon landing!)
      const lightPillarMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const lightPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8, 7.5, 95, 24, 1, true),
        lightPillarMat
      );
      lightPillar.position.y = 45;
      sanctuaryGroup.add(lightPillar);

      const shockwaveMat = new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const landingShockwave = new THREE.Mesh(
        new THREE.TorusGeometry(2, 0.35, 12, 64),
        shockwaveMat
      );
      landingShockwave.rotation.x = Math.PI / 2;
      landingShockwave.position.y = 6.6;
      sanctuaryGroup.add(landingShockwave);

      scene.add(sanctuaryGroup);

      // ======================================================================
      // 12. HERO GUIDE: 3D GOLDEN WISHING STAR Star SPIRIT + DYNAMIC POINT LIGHT + 3D TRAIL
      // ======================================================================
      const StarGroup = new THREE.Group();

      // Radiant 3D Diamond Star Core
      const StarCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      StarGroup.add(StarCore);

      // Volumetric Golden Bloom Halo Sprite
      const StarHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xf5d78e,
          transparent: true,
          opacity: 0.98,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      StarHalo.scale.set(7.5, 7.5, 1);
      StarGroup.add(StarHalo);

      // 2 Orbiting 3D Gyroscopic Astrolabe Rings around the Spirit
      const StarGyro1 = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.045, 8, 36),
        new THREE.MeshBasicMaterial({ color: 0xfde68a })
      );
      const StarGyro2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.7, 0.038, 8, 36),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd })
      );
      StarGroup.add(StarGyro1, StarGyro2);

      // 4 Fluttering 3D Translucent Crystal Light-Wings
      const wingMat = new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const leftWingPivot = new THREE.Group();
      const rightWingPivot = new THREE.Group();

      const upperWingGeo = new THREE.ConeGeometry(0.75, 2.5, 4);
      upperWingGeo.rotateZ(-Math.PI / 2);
      upperWingGeo.translate(1.25, 0.35, 0);
      const lowerWingGeo = new THREE.ConeGeometry(0.48, 1.7, 4);
      lowerWingGeo.rotateZ(-Math.PI / 2);
      lowerWingGeo.translate(0.9, -0.35, 0);

      rightWingPivot.add(
        new THREE.Mesh(upperWingGeo, wingMat),
        new THREE.Mesh(lowerWingGeo, wingMat)
      );

      const leftUpper = new THREE.Mesh(upperWingGeo, wingMat);
      leftUpper.scale.x = -1;
      const leftLower = new THREE.Mesh(lowerWingGeo, wingMat);
      leftLower.scale.x = -1;
      leftWingPivot.add(leftUpper, leftLower);

      StarGroup.add(leftWingPivot, rightWingPivot);

      // Real Dynamic 3D PointLight illuminating trees, clocktower, bridge & sanctuary pillars!
      const StarLight = new THREE.PointLight(0xfde68a, 3.2, 46, 1.6);
      StarGroup.add(StarLight);
      scene.add(StarGroup);

      // 3D Sparkling Stardust Trail Particles emitted in (X, Y, Z) behind the Star Spirit
      const maxTrailSparks = isMobile ? 160 : 260;
      const trailSparkPos = new Float32Array(maxTrailSparks * 3);
      const trailSparkVel = new Float32Array(maxTrailSparks * 3);
      const trailSparkLife = new Float32Array(maxTrailSparks);
      for (let i = 0; i < maxTrailSparks; i++) {
        trailSparkLife[i] = 0;
        trailSparkPos[i * 3 + 1] = -9999;
      }
      const trailSparkGeo = new THREE.BufferGeometry();
      trailSparkGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(trailSparkPos, 3)
      );
      const trailSparkMat = new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 1.45,
        map: glowTex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const trailSparksMesh = new THREE.Points(trailSparkGeo, trailSparkMat);
      scene.add(trailSparksMesh);
      let nextSparkCursor = 0;

      const emit3DSpark = (
        x: number,
        y: number,
        z: number,
        vx: number,
        vy: number,
        vz: number
      ) => {
        const idx = nextSparkCursor % maxTrailSparks;
        nextSparkCursor += 1;
        trailSparkPos[idx * 3] = x;
        trailSparkPos[idx * 3 + 1] = y;
        trailSparkPos[idx * 3 + 2] = z;
        trailSparkVel[idx * 3] = vx;
        trailSparkVel[idx * 3 + 1] = vy;
        trailSparkVel[idx * 3 + 2] = vz;
        trailSparkLife[idx] = 1.0;
      };

      // ======================================================================
      // 13. 3D VOLUMETRIC MULTI-SHELL FIREWORKS ENGINE (Rockets + 3D Shells + Sky Flash Lights)
      // ======================================================================
      const rockets3D: ThreeFireworkRocket[] = [];
      const explosions3D: ThreeFireworkExplosion[] = [];
      const fwPalette = [
        0xf5d78e,
        0xfffbeb,
        0xfbbf24,
        0x38bdf8,
        0xf472b6,
        0xa78bfa,
        0x34d399,
      ];

      const spawn3DFireworkExplosion = (
        wx: number,
        wy: number,
        wz: number,
        colorHex?: number,
        withRing = true
      ) => {
        const chosenColor =
          colorHex || fwPalette[Math.floor(Math.random() * fwPalette.length)];
        const count = isMobile ? 85 : 140;
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(count * 3);
        const vel = new Float32Array(count * 3);
        const cols = new Float32Array(count * 3);

        const mainCol = new THREE.Color(chosenColor);
        const coreCol = new THREE.Color(0xfffbeb);

        for (let i = 0; i < count; i++) {
          pos[i * 3] = wx;
          pos[i * 3 + 1] = wy;
          pos[i * 3 + 2] = wz;

          // Double-shell peony + chrysanthemum 3D spherical distribution
          const isInnerCore = i % 4 === 0;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = isInnerCore
            ? 0.18 + Math.random() * 0.22
            : 0.42 + Math.random() * 0.45;

          vel[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
          vel[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
          vel[i * 3 + 2] = Math.cos(phi) * speed;

          const c = isInnerCore ? coreCol : mainCol;
          cols[i * 3] = c.r;
          cols[i * 3 + 1] = c.g;
          cols[i * 3 + 2] = c.b;
        }

        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

        const mat = new THREE.PointsMaterial({
          size: isMobile ? 2.1 : 1.9,
          map: glowTex,
          vertexColors: true,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });

        const points = new THREE.Points(geo, mat);
        scene.add(points);

        // Optional Saturn 3D Shockwave Ring inside the explosion
        let ringMesh: any | null = null;
        if (withRing) {
          ringMesh = new THREE.Mesh(
            new THREE.TorusGeometry(1.2, 0.12, 8, 36),
            new THREE.MeshBasicMaterial({
              color: chosenColor,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          ringMesh.position.set(wx, wy, wz);
          ringMesh.rotation.set(
            Math.random() * Math.PI,
            Math.random() * Math.PI,
            0
          );
          scene.add(ringMesh);
        }

        // Dynamic Sky Flash Light illuminating the 3D Sanctuary below!
        let flashLight: any | null = null;
        if (explosions3D.length < 4) {
          flashLight = new THREE.PointLight(chosenColor, 3.8, 95, 1.5);
          flashLight.position.set(wx, wy, wz);
          scene.add(flashLight);
        }

        explosions3D.push({
          points,
          velocities: vel,
          ringMesh,
          flashLight,
          age: 0,
          maxAge: 88,
        });
      };

      const launch3DRocket = (
        targetX: number,
        targetY: number,
        targetZ: number,
        playWhistle = true
      ) => {
        const startX = sanctuaryPos.x + (Math.random() - 0.5) * 32;
        const startY = sanctuaryPos.y - 6;
        const startZ = sanctuaryPos.z + (Math.random() - 0.5) * 26;
        const colorHex =
          fwPalette[Math.floor(Math.random() * fwPalette.length)];

        const rocketSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            color: 0xfffbeb,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        rocketSprite.scale.set(3.2, 3.2, 1);
        rocketSprite.position.set(startX, startY, startZ);
        scene.add(rocketSprite);

        const trailGeo = new THREE.BufferGeometry();
        const trailPos = new Float32Array(12 * 3);
        for (let t = 0; t < 12; t++) {
          trailPos[t * 3] = startX;
          trailPos[t * 3 + 1] = startY;
          trailPos[t * 3 + 2] = startZ;
        }
        trailGeo.setAttribute(
          'position',
          new THREE.BufferAttribute(trailPos, 3)
        );
        const trailLine = new THREE.Line(
          trailGeo,
          new THREE.LineBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
          })
        );
        scene.add(trailLine);

        const frames = 30;
        const vel = new THREE.Vector3(
          (targetX - startX) / frames,
          (targetY - startY) / frames,
          (targetZ - startZ) / frames
        );

        rockets3D.push({
          mesh: rocketSprite,
          vel,
          targetY,
          colorHex,
          trailHistory: [],
          trailLine,
        });

        if (playWhistle) {
          audioSynth.playFireworkBurst(true);
        }
      };

      // ======================================================================
      // 14. INTERACTIVE 3D CAMERA PARALLAX & 3D RAYCAST TOUCH/CLICK INTERACTIONS
      // ======================================================================
      const pointerParallax = { targetX: 0, targetY: 0, curX: 0, curY: 0 };
      const raycaster = new THREE.Raycaster();
      const ndcPointer = new THREE.Vector2();

      const handlePointerMove = (e: PointerEvent) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
        pointerParallax.targetX = nx;
        pointerParallax.targetY = ny;
      };

      const handlePointerDown = (e: PointerEvent) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
        pointerParallax.targetX = nx;
        pointerParallax.targetY = ny;

        ndcPointer.set(nx, ny);
        raycaster.setFromCamera(ndcPointer, camera);

        if (phaseRef.current === 'finale') {
          // Unproject tap onto a 3D plane right above the Wishing Sanctuary!
          const distToSanctuary = camera.position.distanceTo(sanctuaryPos);
          const burstPos = new THREE.Vector3()
            .copy(camera.position)
            .add(
              raycaster.ray.direction
                .clone()
                .multiplyScalar(distToSanctuary * 0.92)
            );
          spawn3DFireworkExplosion(
            burstPos.x,
            burstPos.y,
            burstPos.z,
            undefined,
            true
          );
          audioSynth.playFireworkBurst(false);
        } else if (phaseRef.current === 'journey') {
          // Spawn a 3D spiral of golden stardust right in 3D space ahead of the tap!
          audioSynth.playChime(Math.floor(Math.random() * 7));
          const tap3D = new THREE.Vector3()
            .copy(camera.position)
            .add(raycaster.ray.direction.clone().multiplyScalar(22));
          for (let s = 0; s < 20; s++) {
            const ang = (Math.PI * 2 * s) / 20;
            emit3DSpark(
              tap3D.x,
              tap3D.y,
              tap3D.z,
              Math.cos(ang) * 0.24,
              Math.sin(ang) * 0.24,
              (Math.random() - 0.5) * 0.24
            );
          }
        }
      };

      const domEl = renderer.domElement;
      window.addEventListener('pointermove', handlePointerMove);
      domEl.addEventListener('pointerdown', handlePointerDown);

      const handleResize = () => {
        const w = window.innerWidth;
        const h = Math.max(1, window.innerHeight);
        camera.fov = w < 768 ? 64 : 56;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      // Reusable 3D vectors for smooth zero-GC animation loop
      const smoothedCamPos = new THREE.Vector3(0, 7, 132);
      const smoothedLookAt = new THREE.Vector3(0, 4.5, 112);
      const desiredCamPos = new THREE.Vector3();
      const desiredLookAt = new THREE.Vector3();
      const tangentVec = new THREE.Vector3();

      let shockwaveProgress = 0;
      let lastAutoFireworkTime = 0;

      // ======================================================================
      // 15. MAIN 60FPS 3D / 4D SPACE RENDER LOOP
      // ======================================================================
      const animate = (now: number) => {
        if (cancelled) return;
        const timeSec = now * 0.001;
        const curPhase = phaseRef.current;

        // Smooth interactive pointer parallax
        pointerParallax.curX +=
          (pointerParallax.targetX - pointerParallax.curX) * 0.06;
        pointerParallax.curY +=
          (pointerParallax.targetY - pointerParallax.curY) * 0.06;

        // 1. Compute 3D Journey Spline Progress (0 -> 1 over 22.5 seconds)
        let rawProgress = 0;
        if (curPhase === 'journey') {
          rawProgress = Math.min(
            1,
            Math.max(0, (now - journeyStartRef.current) / JOURNEY_DURATION_MS)
          );
        } else if (curPhase === 'finale') {
          rawProgress = 1;
        }
        // Strictly clamp to [0, 0.999999] for spline sampling so Three.js r128
        // CatmullRomCurve3.getPointAt never indexes past points.length - 1.
        const splineT = Math.min(0.999999, Math.max(0, easeInOutCubic(rawProgress)));

        // Throttled UI progress update
        const pct = Math.round(rawProgress * 100);
        if (pct !== lastPctRef.current) {
          lastPctRef.current = pct;
          onProgressPercentChange(pct);
        }

        // Story audio & caption cues along the 3D realms
        if (curPhase === 'journey') {
          if (rawProgress >= 0.29 && !bellPlayedRef.current) {
            bellPlayedRef.current = true;
            audioSynth.playMidnightBell();
          }
          if (rawProgress >= 0.51 && !portalPlayedRef.current) {
            portalPlayedRef.current = true;
            audioSynth.playPortalWhoosh();
          }

          const cueIdx = STORY_CAPTIONS.findIndex(
            (c) =>
              rawProgress >= c.startProgress && rawProgress <= c.endProgress
          );
          if (cueIdx !== lastCaptionIdxRef.current) {
            lastCaptionIdxRef.current = cueIdx;
            onActiveCaptionChange(cueIdx >= 0 ? STORY_CAPTIONS[cueIdx] : null);
          }
        } else if (lastCaptionIdxRef.current !== -1) {
          lastCaptionIdxRef.current = -1;
          onActiveCaptionChange(null);
        }

        // Detect Grand Landing at the 3D Celestial Wishing Sanctuary!
        if (
          curPhase === 'journey' &&
          rawProgress >= 1 &&
          !landedTriggeredRef.current
        ) {
          landedTriggeredRef.current = true;
          shockwaveProgress = 0.01;

          audioSynth.playMidnightBell();
          audioSynth.playGrandRevealChord();

          // Opening 3D Volumetric Firework Barrage all around the Sanctuary!
          spawn3DFireworkExplosion(
            sanctuaryPos.x,
            sanctuaryPos.y + 24,
            sanctuaryPos.z - 6,
            0xf5d78e,
            true
          );
          audioSynth.playFireworkBurst(false);

          window.setTimeout(() => {
            launch3DRocket(
              sanctuaryPos.x - 20,
              sanctuaryPos.y + 28,
              sanctuaryPos.z - 12,
              true
            );
          }, 260);
          window.setTimeout(() => {
            launch3DRocket(
              sanctuaryPos.x + 20,
              sanctuaryPos.y + 27,
              sanctuaryPos.z - 10,
              true
            );
          }, 540);
          window.setTimeout(() => {
            launch3DRocket(
              sanctuaryPos.x,
              sanctuaryPos.y + 34,
              sanctuaryPos.z - 18,
              false
            );
          }, 920);

          onJourneyLanded();
        }

        // 2. Position & Animate the 3D Golden Wishing Star Star Spirit
        const StarSplinePt = flightCurve.getPointAt(splineT);
        flightCurve.getTangentAt(splineT, tangentVec);
        if (!StarSplinePt) {
          rafId = window.requestAnimationFrame(animate);
          return;
        }

        const weaveX =
          curPhase === 'finale'
            ? Math.sin(timeSec * 1.8) * 0.45
            : Math.cos(timeSec * 2.6) * 1.6;
        const weaveY =
          curPhase === 'finale'
            ? Math.cos(timeSec * 2.2) * 0.45
            : Math.sin(timeSec * 3.2) * 1.2;

        StarGroup.position.set(
          StarSplinePt.x + weaveX,
          StarSplinePt.y + weaveY,
          StarSplinePt.z
        );

        // Animate 3D Fluttering Crystal Wings & Gyroscopic Rings
        const flap = Math.sin(timeSec * 18) * 0.52;
        leftWingPivot.rotation.y = flap;
        rightWingPivot.rotation.y = -flap;
        StarCore.rotation.y = timeSec * 2.5;
        StarCore.rotation.x = timeSec * 1.7;
        StarGyro1.rotation.x = timeSec * 3.1;
        StarGyro1.rotation.y = timeSec * 2.2;
        StarGyro2.rotation.y = -timeSec * 2.8;
        StarGyro2.rotation.z = timeSec * 1.9;

        const haloScale =
          curPhase === 'finale'
            ? 10.5 + Math.sin(timeSec * 3.5) * 1.4
            : 7.5 + Math.sin(timeSec * 5) * 0.7;
        StarHalo.scale.set(haloScale, haloScale, 1);

        // Emit 3D Stardust Trail Particles behind the Star Spirit
        for (let e = 0; e < 2; e++) {
          emit3DSpark(
            StarGroup.position.x + (Math.random() - 0.5) * 0.7,
            StarGroup.position.y + (Math.random() - 0.5) * 0.7,
            StarGroup.position.z + (Math.random() - 0.5) * 0.7,
            (Math.random() - 0.5) * 0.08,
            (Math.random() - 0.5) * 0.08 - 0.02,
            0.05 + Math.random() * 0.08
          );
        }

        // Update 3D Stardust Particles
        for (let i = 0; i < maxTrailSparks; i++) {
          if (trailSparkLife[i] > 0) {
            trailSparkPos[i * 3] += trailSparkVel[i * 3];
            trailSparkPos[i * 3 + 1] += trailSparkVel[i * 3 + 1];
            trailSparkPos[i * 3 + 2] += trailSparkVel[i * 3 + 2];
            trailSparkLife[i] -= 0.016;
            if (trailSparkLife[i] <= 0) {
              trailSparkPos[i * 3 + 1] = -9999;
            }
          }
        }
        trailSparkGeo.attributes.position.needsUpdate = true;

        // 3. 3D Camera Chase Choreography -> Majestic 3D Orbital Drift in Finale!
        let bankAngle = 0;
        if (curPhase === 'finale') {
          // Gentle 3D orbit around the illuminated Wishing Sanctuary keeping the 3D Moon & Aurora in view!
          const orbitAngle = Math.sin(timeSec * 0.24) * 0.42;
          const camDist = window.innerWidth < 768 ? 38 : 32;
          desiredCamPos.set(
            sanctuaryPos.x +
              Math.sin(orbitAngle) * camDist +
              pointerParallax.curX * 4.5,
            sanctuaryPos.y + 8.5 + pointerParallax.curY * 3.0,
            sanctuaryPos.z + Math.cos(orbitAngle) * camDist
          );
          desiredLookAt.set(
            sanctuaryPos.x,
            sanctuaryPos.y + 11.5,
            sanctuaryPos.z
          );
        } else if (curPhase === 'gate') {
          desiredCamPos.set(
            Math.sin(timeSec * 0.35) * 3.5 + pointerParallax.curX * 2.5,
            6.8 + pointerParallax.curY * 1.6,
            130
          );
          desiredLookAt.set(
            StarGroup.position.x,
            StarGroup.position.y + 0.5,
            StarGroup.position.z - 8
          );
        } else {
          // Dynamic 3D Chase Camera following behind & slightly above along the 3D tangent!
          const camT = Math.min(0.999999, Math.max(0, splineT - 0.048));
          const camBasePt = flightCurve.getPointAt(camT) || StarSplinePt;
          desiredCamPos.set(
            camBasePt.x + pointerParallax.curX * 4.2,
            camBasePt.y + 3.4 + pointerParallax.curY * 2.8,
            camBasePt.z + 14.5
          );
          desiredLookAt.set(
            StarGroup.position.x + tangentVec.x * 6,
            StarGroup.position.y + tangentVec.y * 4 + 1.0,
            StarGroup.position.z + tangentVec.z * 10
          );
          bankAngle = -tangentVec.x * 0.24 - pointerParallax.curX * 0.06;
        }

        smoothedCamPos.lerp(desiredCamPos, 0.065);
        smoothedLookAt.lerp(desiredLookAt, 0.085);
        camera.position.copy(smoothedCamPos);
        camera.lookAt(smoothedLookAt);
        camera.rotation.z += (bankAngle - camera.rotation.z) * 0.06;

        // 4. REAL-TIME 4D MATHEMATICS: Rotate & Project Both 4D Hypercubes (Portal + Sanctuary)
        const portalPosAttr = tesseractGeo.attributes.position
          .array as Float32Array;
        const sanctPosAttr = sanctuaryHyperGeo.attributes.position
          .array as Float32Array;

        const projectedPortalVerts = tesseractData.vertices.map((v) =>
          project4DVertexTo3D(
            v,
            timeSec * 0.95,
            timeSec * 0.72,
            timeSec * 0.54,
            timeSec * 0.38,
            13.5
          )
        );
        const projectedSanctVerts = tesseractData.vertices.map((v) =>
          project4DVertexTo3D(
            v,
            -timeSec * 1.15,
            timeSec * 0.85,
            timeSec * 0.65,
            timeSec * 0.5,
            3.2
          )
        );

        for (let v = 0; v < 16; v++) {
          const pv = projectedPortalVerts[v];
          tesseractNodeSprites[v].position.set(pv.x, pv.y, pv.z);
          const sScale = 1.4 + pv.wFactor * 2.2;
          tesseractNodeSprites[v].scale.set(sScale, sScale, 1);
        }

        for (let eIdx = 0; eIdx < tesseractData.edges.length; eIdx++) {
          const [a, b] = tesseractData.edges[eIdx];
          const pa = projectedPortalVerts[a];
          const pb = projectedPortalVerts[b];
          portalPosAttr[eIdx * 6] = pa.x;
          portalPosAttr[eIdx * 6 + 1] = pa.y;
          portalPosAttr[eIdx * 6 + 2] = pa.z;
          portalPosAttr[eIdx * 6 + 3] = pb.x;
          portalPosAttr[eIdx * 6 + 4] = pb.y;
          portalPosAttr[eIdx * 6 + 5] = pb.z;

          const sa = projectedSanctVerts[a];
          const sb = projectedSanctVerts[b];
          sanctPosAttr[eIdx * 6] = sa.x;
          sanctPosAttr[eIdx * 6 + 1] = sa.y;
          sanctPosAttr[eIdx * 6 + 2] = sa.z;
          sanctPosAttr[eIdx * 6 + 3] = sb.x;
          sanctPosAttr[eIdx * 6 + 4] = sb.y;
          sanctPosAttr[eIdx * 6 + 5] = sb.z;
        }
        tesseractGeo.attributes.position.needsUpdate = true;
        sanctuaryHyperGeo.attributes.position.needsUpdate = true;

        wormholeRings.forEach((wr, idx) => {
          wr.rotation.z = timeSec * (idx % 2 === 0 ? 0.6 : -0.6);
          const pulse = 1 + Math.sin(timeSec * 2.5 + idx * 0.7) * 0.06;
          wr.scale.set(pulse, pulse, 1);
        });

        // 5. Update 4D Hyper-Warp Star Streaks (Peak intensity when diving through the 4D Portal!)
        const distToPortal = camera.position.distanceTo(portalCenter);
        const portalWarpFactor =
          curPhase === 'journey'
            ? Math.max(0.18, 1 - Math.min(1, distToPortal / 85))
            : 0;
        streakMat.opacity = portalWarpFactor * 0.72;

        if (streakMat.opacity > 0.02) {
          const sArr = streakGeo.attributes.position.array as Float32Array;
          const streakLen = 3.5 + portalWarpFactor * 14;
          for (let i = 0; i < streakCount; i++) {
            const seed = streakSeeds[i];
            const zRel =
              (((seed.zOffset + timeSec * 55 * seed.speed) % 140) + 140) % 140 -
              70;
            const wx = camera.position.x + seed.x;
            const wy = camera.position.y + seed.y;
            const wz = camera.position.z - 25 + zRel;

            sArr[i * 6] = wx;
            sArr[i * 6 + 1] = wy;
            sArr[i * 6 + 2] = wz;
            sArr[i * 6 + 3] = wx;
            sArr[i * 6 + 4] = wy;
            sArr[i * 6 + 5] = wz - streakLen;
          }
          streakGeo.attributes.position.needsUpdate = true;
        }

        // 6. Animate 4D Spacetime Wave Field & 3D Aurora Borealis Curtains & 3D Moon
        const wArr = waveGeo.attributes.position.array as Float32Array;
        for (let r = 0; r < waveRows; r++) {
          for (let c = 0; c < waveCols; c++) {
            const idx = (r * waveCols + c) * 3;
            const wx = wArr[idx];
            const wz = wArr[idx + 2];
            wArr[idx + 1] =
              -7.5 +
              Math.sin(wx * 0.12 + timeSec * 1.4) * 1.8 +
              Math.cos(wz * 0.09 + timeSec * 1.1) * 1.8;
          }
        }
        waveGeo.attributes.position.needsUpdate = true;

        auroraRibbons.forEach((ar) => {
          const posAttr = ar.mesh.geometry.attributes.position;
          const arr = posAttr.array as Float32Array;
          for (let k = 0; k < arr.length; k += 3) {
            const origX = arr[k];
            arr[k + 2] =
              Math.sin(origX * 0.07 + timeSec * 1.3 + ar.phase) * 6.5 +
              Math.cos(origX * 0.03 - timeSec * 0.8) * 3.5;
          }
          posAttr.needsUpdate = true;
        });

        // Subtle axial rotation of the 3D Moon & orbital ring
        moonMesh.rotation.y = -0.6 + Math.sin(timeSec * 0.15) * 0.08;
        moonOrbitRing.rotation.z = timeSec * 0.12;

        // 7. Animate 3D Clocktower Hands (sweeping to 12:00) & Orbiting Chrono-Rings
        const clockSweep = Math.min(1, Math.max(0, (rawProgress - 0.12) / 0.25));
        minuteHandPivot.rotation.x = (1 - clockSweep) * 1.45;
        hourHandPivot.rotation.x = (1 - clockSweep) * 0.25;
        towerChronoRings.forEach((ring, idx) => {
          ring.rotation.x = timeSec * (0.5 + idx * 0.22);
          ring.rotation.y = timeSec * (idx % 2 === 0 ? 0.65 : -0.55);
        });

        // 8. Ignite & Float 3D Sky Lanterns dynamically as the Star Spirit flies past!
        for (let i = 0; i < lanterns3D.length; i++) {
          const l = lanterns3D[i];
          if (!l.lit && StarGroup.position.distanceTo(l.group.position) < 34) {
            l.lit = true;
            l.bodyMat.color.setHex(0xf59e0b);
            l.bodyMat.emissive.setHex(0xfde68a);
            l.bodyMat.emissiveIntensity = 0.95;
            l.flameSprite.material.opacity = 0.88;
            if (curPhase === 'journey' && i % 3 === 0) {
              audioSynth.playChime(i % 7);
            }
          }
          if (l.lit) {
            l.riseOffset = Math.min(36, l.riseOffset + 0.045);
          }
          l.group.position.y =
            l.basePos.y +
            l.riseOffset +
            Math.sin(timeSec * 1.6 + l.phase) * 0.6;
          l.group.position.x =
            l.basePos.x + Math.cos(timeSec * 1.1 + l.phase) * 0.5;
          l.group.rotation.y = timeSec * 0.5 + l.phase;
        }

        // 9. Animate 3D Wishing Sanctuary Rings, Landing Light Pillar & Shockwave
        sanctuaryOuterRing1.rotation.z = timeSec * 0.32;
        sanctuaryOuterRing2.rotation.z = -timeSec * 0.25;
        crownFinial.rotation.y = timeSec * 1.6;
        yearBannerSprite.position.y =
          pavilionFloorY + 21.8 + Math.sin(timeSec * 2.1) * 0.45;
        garlandBulbs.forEach((bulb, bIdx) => {
          const pulse = 0.78 + Math.sin(timeSec * 4.5 + bIdx * 0.9) * 0.32;
          bulb.scale.setScalar(pulse);
        });

        if (shockwaveProgress > 0) {
          shockwaveProgress += 0.022;
          const sScale = 1 + shockwaveProgress * 22;
          landingShockwave.scale.set(sScale, sScale, 1);
          shockwaveMat.opacity = Math.max(0, 1 - shockwaveProgress);
          if (shockwaveProgress >= 1) {
            shockwaveProgress = 0;
          }
        }

        if (curPhase === 'finale') {
          lightPillarMat.opacity =
            0.16 + Math.sin(timeSec * 2.4) * 0.05;
        }

        // 10. Update 3D Rockets & Volumetric 3D Firework Explosions in Finale
        if (curPhase === 'journey' && scene.fog) {
          (scene.fog as any).density = 0.0042 + Math.sin(timeSec * 1.8) * 0.00045;
        }
        if (curPhase === 'finale' && now - lastAutoFireworkTime > 950) {
          const rx = sanctuaryPos.x + (Math.random() - 0.5) * 46;
          const ry = sanctuaryPos.y + 18 + Math.random() * 20;
          const rz = sanctuaryPos.z - 14 + (Math.random() - 0.5) * 26;
          launch3DRocket(rx, ry, rz, Math.random() > 0.45);
          lastAutoFireworkTime = now;
        }

        for (let i = rockets3D.length - 1; i >= 0; i--) {
          const r = rockets3D[i];
          r.mesh.position.add(r.vel);
          r.trailHistory.unshift({
            x: r.mesh.position.x,
            y: r.mesh.position.y,
            z: r.mesh.position.z,
          });
          if (r.trailHistory.length > 12) r.trailHistory.pop();

          const tArr = r.trailLine.geometry.attributes.position
            .array as Float32Array;
          for (let t = 0; t < 12; t++) {
            const pt =
              r.trailHistory[Math.min(t, r.trailHistory.length - 1)];
            tArr[t * 3] = pt.x;
            tArr[t * 3 + 1] = pt.y;
            tArr[t * 3 + 2] = pt.z;
          }
          r.trailLine.geometry.attributes.position.needsUpdate = true;

          if (r.mesh.position.y >= r.targetY) {
            spawn3DFireworkExplosion(
              r.mesh.position.x,
              r.mesh.position.y,
              r.mesh.position.z,
              r.colorHex,
              Math.random() > 0.3
            );
            audioSynth.playFireworkBurst(false);

            scene.remove(r.mesh);
            scene.remove(r.trailLine);
            r.mesh.material.dispose();
            r.trailLine.geometry.dispose();
            r.trailLine.material.dispose();
            rockets3D.splice(i, 1);
          }
        }

        for (let i = explosions3D.length - 1; i >= 0; i--) {
          const ex = explosions3D[i];
          ex.age += 1;
          const lifeRatio = 1 - ex.age / ex.maxAge;

          const pAttr = ex.points.geometry.attributes.position;
          const arr = pAttr.array as Float32Array;
          for (let p = 0; p < arr.length; p += 3) {
            arr[p] += ex.velocities[p];
            arr[p + 1] += ex.velocities[p + 1];
            arr[p + 2] += ex.velocities[p + 2];

            ex.velocities[p] *= 0.968;
            ex.velocities[p + 1] = ex.velocities[p + 1] * 0.968 - 0.0045;
            ex.velocities[p + 2] *= 0.968;
          }
          pAttr.needsUpdate = true;
          const flicker =
            lifeRatio < 0.45
              ? 0.65 + 0.35 * Math.sin(ex.age * 1.5 + i * 2.1)
              : 1;
          ex.points.material.opacity = Math.max(0, lifeRatio * flicker);

          if (ex.ringMesh) {
            const rs = 1 + ex.age * 0.22;
            ex.ringMesh.scale.set(rs, rs, rs);
            ex.ringMesh.material.opacity = Math.max(0, lifeRatio * 0.8);
          }

          if (ex.flashLight) {
            ex.flashLight.intensity = Math.max(0, lifeRatio * 4.2);
          }

          if (ex.age >= ex.maxAge) {
            scene.remove(ex.points);
            ex.points.geometry.dispose();
            ex.points.material.dispose();
            if (ex.ringMesh) {
              scene.remove(ex.ringMesh);
              ex.ringMesh.geometry.dispose();
              ex.ringMesh.material.dispose();
            }
            if (ex.flashLight) {
              scene.remove(ex.flashLight);
            }
            explosions3D.splice(i, 1);
          }
        }

        renderer.render(scene, camera);
        rafId = window.requestAnimationFrame(animate);
      };

      const safeAnimate = (now: number) => {
        try {
          animate(now);
        } catch {
          if (!cancelled) {
            rafId = window.requestAnimationFrame(safeAnimate);
          }
        }
      };

      rafId = window.requestAnimationFrame(safeAnimate);

      cleanupScene = () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('pointermove', handlePointerMove);
        domEl.removeEventListener('pointerdown', handlePointerDown);

        rockets3D.forEach((r) => {
          scene.remove(r.mesh);
          scene.remove(r.trailLine);
          r.trailLine.geometry.dispose();
          r.trailLine.material.dispose();
        });
        explosions3D.forEach((ex) => {
          scene.remove(ex.points);
          ex.points.geometry.dispose();
          ex.points.material.dispose();
          if (ex.ringMesh) {
            scene.remove(ex.ringMesh);
            ex.ringMesh.geometry.dispose();
            ex.ringMesh.material.dispose();
          }
        });

        glowTex.dispose();
        blueGlowTex.dispose();
        yearTex.dispose();
        moonColorMap.dispose();
        moonBumpMap.dispose();
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
      };
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (cleanupScene) cleanupScene();
    };
  }, [onActiveCaptionChange, onProgressPercentChange, onJourneyLanded]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-10 w-full h-screen h-[100dvh] touch-none cursor-pointer"
    />
  );
};

// ============================================================================
// TOP AUDIO & JOURNEY PROGRESS CHROME
// ============================================================================

const MusicController: React.FC<{
  started: boolean;
  muted: boolean;
  onToggle: () => void;
}> = ({ started, muted, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={muted || !started ? 'Unmute sound' : 'Mute sound'}
    className="fixed top-4 right-4 sm:top-6 sm:right-6 z-40 min-h-[40px] px-3.5 py-2 rounded-full bg-[#080d24]/80 hover:bg-[#0d1638]/90 active:scale-95 backdrop-blur-md border border-[#f5d78e]/30 text-[#f5d78e] flex items-center gap-2 text-xs tracking-wider uppercase shadow-[0_4px_20px_rgba(0,0,0,0.4)] transition-all"
  >
    {!started || muted ? (
      <VolumeX className="w-4 h-4 text-[#cbd5e1]" />
    ) : (
      <Volume2 className="w-4 h-4 text-[#f5d78e]" />
    )}
    <span className="hidden sm:inline">
      {!started || muted ? 'Sound Off' : 'Sound On'}
    </span>
  </button>
);

// ============================================================================
// MAIN SINGLE-PAGE starlight APPLICATION
// ============================================================================

export const ConfettiPaperPops: React.FC<{ active: boolean }> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#fde68a', '#f5d78e', '#38bdf8', '#f472b6', '#a78bfa', '#34d399', '#ffffff'];
    interface Piece {
      x: number;
      y: number;
      vx: number;
      vy: number;
      w: number;
      h: number;
      color: string;
      rot: number;
      vRot: number;
      tilt: number;
      vTilt: number;
      life: number;
    }

    const pieces: Piece[] = [];
    const spawnPop = (originX: number, originY: number, dirX: number) => {
      for (let i = 0; i < 42; i++) {
        const angle = -Math.PI / 2 + dirX * (0.2 + Math.random() * 0.65) + (Math.random() - 0.5) * 0.5;
        const speed = 7 + Math.random() * 11;
        pieces.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          color: colors[Math.floor(Math.random() * colors.length)],
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.22,
          tilt: Math.random() * Math.PI,
          vTilt: 0.08 + Math.random() * 0.14,
          life: 1,
        });
      }
    };

    // Initial paper pops from left and right bottom corners
    spawnPop(canvas.width * 0.12, canvas.height * 0.92, 0.7);
    spawnPop(canvas.width * 0.88, canvas.height * 0.92, -0.7);

    const popInterval = window.setInterval(() => {
      spawnPop(canvas.width * (0.15 + Math.random() * 0.7), canvas.height * 0.95, (Math.random() - 0.5) * 0.8);
    }, 3200);

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.24;
        p.rot += p.vRot;
        p.tilt += p.vTilt;
        p.life -= 0.0045;

        if (p.life <= 0 || p.y > canvas.height + 40) {
          pieces.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.globalAlpha = Math.min(1, p.life * 1.4);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    };
    tick();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(popInterval);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-20 pointer-events-none"
    />
  );
};

function App() {
  const [phase, setPhase] = useState<JourneyPhase>('journey');
  const [recipientName, setRecipientName] = useState<string>(() =>
    getRecipientNameFromUrl()
  );
  const [audioStarted, setAudioStarted] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [activeCaption, setActiveCaption] = useState<StoryCaptionCue | null>(
    null
  );
  const [progressPct, setProgressPct] = useState<number>(0);

  useEffect(() => {
    document.title =
      phase === 'finale'
        ? `Happy New Year, ${recipientName}!`
        : 'A Midnight 3D starlight Journey';
  }, [phase, recipientName]);

  useEffect(() => {
    const syncNameFromUrl = () => {
      setRecipientName(getRecipientNameFromUrl());
    };
    window.addEventListener('popstate', syncNameFromUrl);
    window.addEventListener('hashchange', syncNameFromUrl);

    return () => {
      window.removeEventListener('popstate', syncNameFromUrl);
      window.removeEventListener('hashchange', syncNameFromUrl);
      audioSynth.dispose();
    };
  }, []);

  const handleStartStarlight = useCallback(() => {
    audioSynth.startAmbient();
    audioSynth.playChime(2);
    setAudioStarted(true);
    setMuted(audioSynth.getMuted());
    setPhase('journey');
  }, []);

  const handleToggleAudio = useCallback(() => {
    if (!audioStarted) {
      setAudioStarted(true);
    }
    const nextMuted = audioSynth.toggleMute();
    setMuted(nextMuted);
  }, [audioStarted]);

  const handleJourneyLanded = useCallback(() => {
    setPhase('finale');
  }, []);

  const handleReplay = useCallback(() => {
    audioSynth.playChime(0);
    setProgressPct(0);
    setPhase('journey');
  }, []);

  return (
    <AppErrorBoundary>
      <div className="relative w-full min-h-screen min-h-[100dvh] overflow-hidden bg-[#040714] text-[#f8fafc] select-none">
        {/* Custom Editorial Typography & Smooth Cinematic Reveal Animations */}
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap');

          html, body {
            margin: 0;
            padding: 0;
            background-color: #040714;
            color: #f8fafc;
            font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
            overscroll-behavior: none;
            -webkit-tap-highlight-color: transparent;
          }

          .font-editorial {
            font-family: 'Cormorant Garamond', Georgia, serif;
          }

          .champagne-title-glow {
            filter: drop-shadow(0 0 28px rgba(245, 215, 142, 0.65))
                    drop-shadow(0 4px 18px rgba(0, 0, 0, 0.9));
          }

          @keyframes goldSweep {
            0% { transform: translateX(-130%) skewX(-18deg); }
            100% { transform: translateX(230%) skewX(-18deg); }
          }

          .gold-shimmer-sweep::after {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 45%;
            height: 100%;
            background: linear-gradient(
              90deg,
              rgba(255, 255, 255, 0) 0%,
              rgba(245, 215, 142, 0.38) 50%,
              rgba(255, 255, 255, 0) 100%
            );
            animation: goldSweep 3.2s infinite ease-in-out;
          }

          @keyframes storyCaptionFade {
            0% { opacity: 0; transform: translate3d(0, 14px, 0); }
            100% { opacity: 1; transform: translate3d(0, 0, 0); }
          }
          .animate-story-caption {
            animation: storyCaptionFade 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
          }

          @keyframes suddenReveal {
            0% { opacity: 0; transform: translate3d(0, 26px, 0) scale(0.72); }
            65% { opacity: 1; transform: translate3d(0, -4px, 0) scale(1.04); }
            100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
          }
          .animate-sudden-reveal {
            animation: suddenReveal 1.15s cubic-bezier(0.22, 1, 0.36, 1) both;
          }

          @keyframes gentleFloat {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-6px); }
          }
          .animate-gentle-float {
            animation: gentleFloat 4s ease-in-out infinite;
          }
          @keyframes finaleCardFloat {
            0%, 100% {
              transform: translateY(0px);
              box-shadow: 0 0 40px rgba(245, 215, 142, 0.22), inset 0 0 24px rgba(245, 215, 142, 0.06);
            }
            50% {
              transform: translateY(-6px);
              box-shadow: 0 0 65px rgba(245, 215, 142, 0.42), inset 0 0 32px rgba(245, 215, 142, 0.14);
            }
          }
          .animate-finale-card {
            animation: suddenReveal 1.15s cubic-bezier(0.22, 1, 0.36, 1) both,
                       finaleCardFloat 4.5s ease-in-out 1.15s infinite;
          }

          @keyframes nameShimmer {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
          .animate-name-shimmer {
            background-size: 200% auto;
            animation: nameShimmer 4s ease-in-out infinite;
          }
        `}</style>

        {/* Deep Midnight Sky Gradient Backdrop */}
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 22%, #101c46 0%, #070b1e 58%, #03050f 100%)',
          }}
        />

        {/* Unified Three.js 3D & 4D Space starlight World, Realistic 3D Moon, 4D Tesseract Portal & 3D Fireworks */}
        <ThreeDFourDStarlightScene
          phase={phase}
          onActiveCaptionChange={setActiveCaption}
          onProgressPercentChange={setProgressPct}
          onJourneyLanded={handleJourneyLanded}
        />

        {phase === 'finale' && (
          <MusicController
            started={audioStarted}
            muted={muted}
            onToggle={handleToggleAudio}
          />
        )}

        {/* Paper Pops (Confetti Bursts) in Finale */}
        <ConfettiPaperPops active={phase === 'finale'} />

        {/* PHASE 3: Sudden Grand Reveal at the Wishing Place Over the Maintained starlight Landscape! */}
        {phase === 'finale' && (
          <div
            className="fixed inset-0 z-30 flex flex-col items-center justify-between pt-16 pb-7 sm:pt-20 sm:pb-10 px-5 pointer-events-none"
            style={{
              paddingBottom: 'max(1.75rem, env(safe-area-inset-bottom, 1.75rem))',
            }}
          >
            {/* Upper-Sky Happy New Year Reveal (Positioned cleanly above the illuminated Wishing Sanctuary!) */}
            <div className="animate-sudden-reveal max-w-3xl mx-auto mt-2 sm:mt-4">
              <div className="animate-gentle-float flex flex-col items-center text-center px-7 py-5 sm:px-10 sm:py-6 rounded-3xl bg-[#080d24]/55 backdrop-blur-md border border-[#f5d78e]/35 shadow-[0_0_50px_rgba(245,215,142,0.28)]">
              <h1 className="font-editorial font-semibold tracking-wider leading-tight flex flex-col items-center">
                <span className="px-4 py-1 rounded-full bg-[#f5d78e]/15 border border-[#f5d78e]/40 text-xs sm:text-sm font-semibold uppercase tracking-[0.45em] text-[#fde68a] drop-shadow-[0_0_12px_rgba(245,215,142,0.85)] mb-3">
                  ✦ 2027 ✦
                </span>
                <span className="text-4xl sm:text-6xl md:text-7xl uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#ffffff] via-[#fff3c4] to-[#d4af37] champagne-title-glow">
                  Happy New Year
                </span>
                <span className="w-24 h-px bg-gradient-to-r from-transparent via-[#f5d78e]/70 to-transparent my-2" />
                <span className="animate-name-shimmer text-5xl sm:text-7xl md:text-8xl italic text-transparent bg-clip-text bg-gradient-to-r from-[#fde68a] via-[#fffbeb] via-[#f5d78e] to-[#d4af37] champagne-title-glow py-1">
                  {recipientName}!
                </span>
              </h1>
              </div>
            </div>

            {/* Bottom Controls: Tap Sky Hint & Replay Story Button */}
            <div className="flex flex-col items-center gap-3">
              <span className="px-4 py-1.5 rounded-full bg-[#080d24]/70 backdrop-blur-md border border-white/10 text-xs text-[#cbd5e1]/90 tracking-wider">
                Tap anywhere in the sky to launch more fireworks
              </span>

              <button
                type="button"
                onClick={handleReplay}
                className="pointer-events-auto min-h-[46px] flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#080d24]/85 hover:bg-[#0d1638]/95 hover:scale-[1.04] active:scale-[0.95] border border-[#f5d78e]/45 text-[#f5d78e] text-xs sm:text-sm tracking-wider uppercase backdrop-blur-md shadow-[0_0_24px_rgba(245,215,142,0.25)] transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Replay Star Tale</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </AppErrorBoundary>
  );
}

export default App;