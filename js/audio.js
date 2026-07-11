// Animal Guesser - Audio Engine (Web Audio API - no external files)
'use strict';

const AudioEngine = (() => {
  let ctx = null;
  let masterGain = null;
  let volume = 0.7;
  let muted = false;

  function init() {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.value = volume;
      masterGain.connect(ctx.destination);
    } catch(e) {
      console.warn('Web Audio API not supported:', e);
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (masterGain) masterGain.gain.value = muted ? 0 : volume;
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain) masterGain.gain.value = muted ? 0 : volume;
    return muted;
  }

  function playTone(freq, type, duration, gainVal = 0.3, delay = 0) {
    if (!ctx || muted) return;
    resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(masterGain);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(0, ctx.currentTime + delay);
    gain.gain.linearRampToValueAtTime(gainVal, ctx.currentTime + delay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.1);
  }

  function playNoise(duration, gainVal = 0.1, delay = 0) {
    if (!ctx || muted) return;
    resume();
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    source.connect(gain);
    gain.connect(masterGain);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    source.start(ctx.currentTime + delay);
  }

  const sounds = {
    correct() {
      playTone(523, 'sine', 0.1, 0.25);
      playTone(659, 'sine', 0.1, 0.25, 0.1);
      playTone(784, 'sine', 0.2, 0.25, 0.2);
    },
    wrong() {
      playTone(200, 'sawtooth', 0.1, 0.2);
      playTone(150, 'sawtooth', 0.15, 0.2, 0.1);
    },
    skip() {
      playTone(400, 'triangle', 0.08, 0.15);
      playTone(350, 'triangle', 0.08, 0.15, 0.08);
    },
    click() {
      playTone(800, 'sine', 0.05, 0.1);
    },
    achievement() {
      [523, 659, 784, 1047].forEach((f, i) => playTone(f, 'sine', 0.15, 0.2, i * 0.1));
    },
    mythical() {
      // Rising arpeggio
      [261, 329, 415, 523, 659, 831, 1047].forEach((f, i) => {
        playTone(f, 'sine', 0.2, 0.3, i * 0.08);
        playTone(f * 2, 'triangle', 0.1, 0.15, i * 0.08 + 0.04);
      });
      playNoise(0.5, 0.05, 0.3);
    },
    doubleScore() {
      // Epic fanfare
      [261, 330, 392, 523, 659, 784].forEach((f, i) => playTone(f, 'sine', 0.3, 0.35, i * 0.07));
      [523, 659, 784, 1047].forEach((f, i) => playTone(f, 'triangle', 0.2, 0.25, 0.5 + i * 0.07));
      playNoise(0.8, 0.08, 0.4);
    },
    leaderboardUp() {
      playTone(440, 'sine', 0.1, 0.2);
      playTone(554, 'sine', 0.1, 0.2, 0.1);
      playTone(659, 'sine', 0.15, 0.2, 0.2);
    },
    legendary() {
      [392, 523, 659, 784].forEach((f, i) => playTone(f, 'sine', 0.2, 0.3, i * 0.1));
    },
    countdown() {
      playTone(880, 'sine', 0.1, 0.2);
    },
    gameEnd() {
      [261, 329, 392, 523].forEach((f, i) => playTone(f, 'sine', 0.2, 0.25, i * 0.1));
    },
    streak5() {
      [440, 554, 659].forEach((f, i) => playTone(f, 'sine', 0.12, 0.25, i * 0.08));
    },
    streak10() {
      [392, 523, 659, 784].forEach((f, i) => playTone(f, 'sine', 0.15, 0.28, i * 0.08));
    },
    streak25() {
      [261, 329, 392, 523, 659].forEach((f, i) => playTone(f, 'sine', 0.2, 0.3, i * 0.07));
      playNoise(0.4, 0.04, 0.2);
    },
    streak50() {
      [261, 330, 392, 523, 659, 784, 1047].forEach((f, i) => playTone(f, 'sine', 0.25, 0.35, i * 0.06));
      [523, 659, 784].forEach((f, i) => playTone(f, 'triangle', 0.15, 0.25, 0.5 + i * 0.08));
      playNoise(0.8, 0.07, 0.4);
    },
    personalRecord() {
      [523, 659, 784, 1047, 1318].forEach((f, i) => playTone(f, 'sine', 0.2, 0.3, i * 0.07));
      playNoise(0.5, 0.05, 0.4);
    },
    blurBonus(elapsedMs) {
      // Calculate a speed factor: 1.0 at 0s down to 0.0 at 6s.
      const factor = Math.max(0, 1 - (elapsedMs / 6000));
      // Start frequency between 440Hz and 880Hz depending on speed
      const baseFreq = 440 + factor * 440;
      // Synthesize a quick, satisfying arpeggio/chime
      [baseFreq, baseFreq * 1.25, baseFreq * 1.5, baseFreq * 2].forEach((f, i) => {
        playTone(f, 'sine', 0.1 + factor * 0.1, 0.25, i * 0.06);
      });
      // Add a higher-pitched triangle tone for extra sparkle on faster guesses
      if (factor > 0.5) {
        [baseFreq * 2.5, baseFreq * 3].forEach((f, i) => {
          playTone(f, 'triangle', 0.08, 0.15, 0.1 + i * 0.05);
        });
      }
    },
    fireworkLaunch() {
      if (!ctx || muted) return;
      resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(masterGain);
      
      osc.type = 'triangle';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.55);
      
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      
      osc.start(now);
      osc.stop(now + 0.65);
    },
    fireworkExplosion(size = 'medium') {
      if (!ctx || muted) return;
      resume();
      const now = ctx.currentTime;
      
      // Low frequency thump
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(masterGain);
      osc.type = 'sawtooth';
      
      const baseFreq = size === 'large' ? 80 : size === 'small' ? 200 : 130;
      const dur = size === 'large' ? 0.75 : size === 'small' ? 0.35 : 0.55;
      const volume = size === 'large' ? 0.25 : size === 'small' ? 0.12 : 0.18;
      
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + dur);
      
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      
      osc.start(now);
      osc.stop(now + dur + 0.05);
      
      // Noise burst for explosion crackle texture
      playNoise(dur, volume * 0.45);
    },
    fireworkSparkle() {
      if (!ctx || muted) return;
      resume();
      // Play 3 quick micro-chimes/sparkles
      for (let i = 0; i < 3; i++) {
        const delay = i * 0.08 + Math.random() * 0.03;
        const freq = 1200 + Math.random() * 600;
        playTone(freq, 'sine', 0.08, 0.06, delay);
      }
    },
    mythicalCelebration() {
      if (!ctx || muted) return;
      resume();
      // Majestic chorus/chimes
      const freqs = [329.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51];
      freqs.forEach((f, i) => {
        playTone(f, 'sine', 0.6, 0.25, i * 0.1);
        playTone(f * 1.5, 'sine', 0.4, 0.12, i * 0.1 + 0.05); // perfect fifth harmony
      });
      // Sweeping noise for background wind/fizz
      playNoise(1.2, 0.03, 0.1);
      playNoise(1.8, 0.02, 0.4);
    }
  };

  return {
    init,
    resume,
    setVolume,
    toggleMute,
    getVolume: () => volume,
    isMuted: () => muted,
    play: (name, ...args) => {
      if (window.Settings) {
        if (name === 'achievement' || name === 'doubleScore') {
          if (!window.Settings.get('soundAchievement')) return;
        }
        if (name === 'correct' || name === 'legendary' || name === 'blurBonus') {
          if (!window.Settings.get('soundDiscovery')) return;
        }
        if (name === 'mythical' || name === 'mythicalCelebration') {
          if (!window.Settings.get('soundMythical')) return;
        }
        if (name === 'fireworkLaunch' || name === 'fireworkExplosion' || name === 'fireworkSparkle') {
          if (!window.Settings.get('soundCelebration')) return;
        }
        if (name === 'leaderboardUp') {
          if (!window.Settings.get('soundLeaderboard')) return;
        }
      }
      if (sounds[name]) sounds[name](...args);
    }
  };
})();

window.AudioEngine = AudioEngine;
