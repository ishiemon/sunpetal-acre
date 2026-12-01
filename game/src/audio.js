// Synthesized WebAudio sound effects for Sunpetal Acre.
// Fully guarded so headless or muted environments never throw.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (ctx) {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      ctx = new AudioCtor();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.08, delay = 0) {
    try {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors in headless or restricted contexts.
    }
  }

  function play(sound) {
    if (muted) return;
    switch (sound) {
      case 'plant':
        tone(280, 420, 0.09, 'triangle', 0.09);
        break;
      case 'water':
        tone(520, 320, 0.14, 'sine', 0.07);
        tone(680, 420, 0.12, 'sine', 0.05, 0.05);
        break;
      case 'harvest':
        tone(523.25, 659.25, 0.1, 'triangle', 0.09);
        tone(659.25, 783.99, 0.14, 'triangle', 0.09, 0.08);
        break;
      case 'bonk':
        tone(220, 95, 0.14, 'square', 0.08);
        tone(580, 740, 0.1, 'triangle', 0.07, 0.07);
        break;
      case 'bloom':
        tone(523.25, 523.25, 0.09, 'sine', 0.08);
        tone(659.25, 659.25, 0.09, 'sine', 0.08, 0.07);
        tone(783.99, 1046.5, 0.18, 'triangle', 0.09, 0.14);
        break;
      case 'crow':
        tone(440, 290, 0.1, 'sawtooth', 0.04);
        break;
      case 'buy':
        tone(620, 880, 0.09, 'triangle', 0.07);
        break;
      case 'trowel':
        tone(240, 170, 0.1, 'triangle', 0.07);
        break;
      case 'refill':
        tone(340, 580, 0.16, 'sine', 0.07);
        break;
      case 'dayEnd':
        tone(440, 392, 0.18, 'triangle', 0.08);
        tone(392, 329.6, 0.22, 'triangle', 0.07, 0.14);
        break;
      case 'goal':
        tone(587.33, 880, 0.14, 'triangle', 0.09);
        tone(880, 1174.66, 0.2, 'triangle', 0.09, 0.1);
        break;
      default:
        break;
    }
  }

  return {
    play,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    setMuted(next) {
      muted = Boolean(next);
    },
  };
}
