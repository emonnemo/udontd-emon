export interface GameAudio {
  isMuted: () => boolean;
  setMuted: (muted: boolean) => void;
  toggleMute: () => boolean;
  isMusicEnabled: () => boolean;
  setMusicEnabled: (enabled: boolean) => void;
  toggleMusic: () => boolean;
  updateMusic: (delta: number, isPlaying: boolean) => void;
  playTailThrow: (opts?: { spicy?: boolean; golden?: boolean }) => void;
  playHit: (opts?: { crit?: boolean; bounce?: boolean; returnHit?: boolean }) => void;
  playConfused: () => void;
  playMunchyChomp: () => void;
  playMunchyFull: () => void;
  playMunchySpicy: () => void;
  playTowerHit: () => void;
  playBerryPickup: (combo?: number) => void;
  playTailRain: () => void;
  playUpgradeBuy: () => void;
  playPerkPick: () => void;
  playBossIncoming: () => void;
  playRunEnd: () => void;
}

const BERRY_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

// Gentle pentatonic music-box lullaby inspired by ../emon
const MUSIC_BOX_MELODY = [
  523.25, 659.25, 783.99, 987.77,
  880.0, 783.99, 659.25, 587.33,
  523.25, 587.33, 659.25, 783.99,
  659.25, 587.33, 523.25, 392.0,
];

export function createGameAudio(initialMuted = false, initialMusic = true): GameAudio {
  let ctx: AudioContext | null = null;
  let muted = initialMuted;
  let musicEnabled = initialMusic;
  let musicStep = 0;
  let musicTimer = 0.6;
  let userGestureUnlocked = false;
  let lastConfusedAt = 0;
  let lastThrowAt = 0;
  let lastHitAt = 0;
  let lastBerryAt = 0;

  function ensureCtx(fromUserGesture = true): AudioContext | null {
    if (muted) return null;
    if (fromUserGesture) userGestureUnlocked = true;
    if (!userGestureUnlocked) return null;
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  }

  function tone(
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    type: OscillatorType = 'sine',
    delay = 0,
    fromGesture = true,
  ): void {
    const audio = ensureCtx(fromGesture);
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + Math.min(0.018, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur: number, vol: number, freq: number, delay = 0): void {
    const audio = ensureCtx();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const count = Math.max(1, Math.floor(audio.sampleRate * dur));
    const buf = audio.createBuffer(1, count, audio.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < count; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / count);
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(1.4, now);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start(now);
  }

  return {
    isMuted: () => muted,
    setMuted(next: boolean) {
      muted = next;
    },
    toggleMute() {
      muted = !muted;
      if (!muted) {
        tone(523.25, 659.25, 0.12, 0.055, 'triangle', 0);
      }
      return muted;
    },
    isMusicEnabled: () => musicEnabled,
    setMusicEnabled(enabled: boolean) {
      musicEnabled = enabled;
    },
    toggleMusic() {
      musicEnabled = !musicEnabled;
      if (musicEnabled && !muted) {
        tone(659.25, 783.99, 0.16, 0.04, 'sine', 0, true);
      }
      return musicEnabled;
    },
    updateMusic(delta, isPlaying) {
      if (muted || !musicEnabled || !userGestureUnlocked) return;
      musicTimer -= delta;
      if (musicTimer <= 0) {
        musicTimer = isPlaying ? 0.56 : 0.72;
        const freq = MUSIC_BOX_MELODY[musicStep % MUSIC_BOX_MELODY.length];
        musicStep++;
        const vol = isPlaying ? 0.022 : 0.015;
        tone(freq, freq, 0.45, vol, 'sine', 0, false);
        tone(freq * 2, freq * 2, 0.22, vol * 0.35, 'triangle', 0, false);
        if (musicStep % 4 === 1) {
          // Soft warm bass bell every bar
          tone(freq * 0.5, freq * 0.5, 0.72, vol * 0.75, 'sine', 0, false);
        }
      }
    },

    playTailThrow(opts) {
      const now = performance.now();
      if (now - lastThrowAt < 55) return;
      lastThrowAt = now;
      if (opts?.golden) {
        tone(540, 1040, 0.14, 0.065, 'triangle', 0);
        tone(880, 1320, 0.14, 0.045, 'sine', 0.04);
      } else if (opts?.spicy) {
        tone(310, 620, 0.13, 0.065, 'sawtooth', 0);
        noise(0.07, 0.04, 1800, 0.01);
      } else {
        tone(260 + Math.random() * 45, 620 + Math.random() * 80, 0.12, 0.06, 'triangle', 0);
        noise(0.06, 0.032, 1500, 0.01);
      }
    },

    playHit(opts) {
      const now = performance.now();
      if (now - lastHitAt < 40) return;
      lastHitAt = now;
      if (opts?.crit) {
        tone(660, 1180, 0.14, 0.075, 'triangle', 0);
        tone(990, 1480, 0.18, 0.055, 'sine', 0.04);
      } else if (opts?.bounce) {
        tone(220, 560, 0.14, 0.065, 'sine', 0);
      } else if (opts?.returnHit) {
        tone(420, 740, 0.1, 0.055, 'triangle', 0);
      } else {
        tone(290 + Math.random() * 40, 155, 0.09, 0.065, 'triangle', 0);
      }
    },

    playConfused() {
      const now = performance.now();
      if (now - lastConfusedAt < 650) return;
      lastConfusedAt = now;
      tone(500, 640, 0.13, 0.042, 'sine', 0);
      tone(640, 470, 0.14, 0.042, 'sine', 0.12);
      tone(470, 610, 0.15, 0.038, 'sine', 0.24);
    },

    playMunchyChomp() {
      tone(420, 190, 0.11, 0.08, 'triangle', 0);
      tone(220, 510, 0.1, 0.06, 'sine', 0.08);
    },

    playMunchyFull() {
      tone(330, 240, 0.18, 0.08, 'triangle', 0);
      tone(523.25, 659.25, 0.18, 0.065, 'sine', 0.14);
      tone(783.99, 783.99, 0.28, 0.065, 'sine', 0.28);
    },

    playMunchySpicy() {
      tone(280, 880, 0.14, 0.09, 'sawtooth', 0);
      noise(0.14, 0.075, 2200, 0.02);
      tone(720, 420, 0.16, 0.07, 'triangle', 0.1);
    },

    playTowerHit() {
      tone(155, 78, 0.16, 0.095, 'triangle', 0);
      noise(0.08, 0.05, 520, 0);
    },

    playBerryPickup(combo = 0) {
      const now = performance.now();
      if (now - lastBerryAt < 50) return;
      lastBerryAt = now;
      const f = BERRY_NOTES[combo % BERRY_NOTES.length];
      tone(f, f * 1.18, 0.11, 0.052, 'sine', 0);
    },

    playTailRain() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => {
        tone(f, f * 1.05, 0.22, 0.06, 'triangle', i * 0.065);
      });
    },

    playUpgradeBuy() {
      tone(523.25, 523.25, 0.12, 0.075, 'triangle', 0);
      tone(659.25, 659.25, 0.14, 0.075, 'triangle', 0.07);
      tone(783.99, 1046.5, 0.22, 0.08, 'sine', 0.14);
    },

    playPerkPick() {
      [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
        tone(f, f, 0.24, 0.068, 'triangle', i * 0.065);
      });
    },

    playBossIncoming() {
      tone(196, 185, 0.26, 0.09, 'triangle', 0);
      tone(246.94, 233, 0.26, 0.09, 'triangle', 0.22);
      tone(164.81, 146.83, 0.48, 0.1, 'sawtooth', 0.44);
    },

    playRunEnd() {
      const notes = [523.25, 440, 392, 329.63];
      notes.forEach((f, i) => {
        tone(f, f, 0.28, 0.065, 'sine', i * 0.11);
      });
    },
  };
}
