/**
 * 音效：用 WebAudio 现场合成，不依赖外部音频文件。
 * 相比纯单音波形，采用基频 + 轻柔高八度泛音与圆润衰减包络，
 * 呈现出清脆柔和的木琴 / 风铃 / 水滴质感。
 *
 * 约束：
 *  - 免打扰 / 关闭音效时不发声。
 *  - 用户主动交互可以在免打扰下显示，但音效一律受 soundEnabled 控制。
 */
(function (global) {
  'use strict';

  const CUES = {
    start: { notes: [523.25, 659.25, 783.99], step: 0.085, sustain: 0.22, type: 'sine', overtone: 0.25, gain: 0.14 },
    'focus-done': { notes: [783.99, 659.25, 783.99, 1046.5], step: 0.12, sustain: 0.28, type: 'sine', overtone: 0.28, gain: 0.16 },
    break: { notes: [587.33, 440, 587.33], step: 0.15, sustain: 0.26, type: 'sine', overtone: 0.2, gain: 0.14 },
    pop: { notes: [783.99, 1174.66], step: 0.06, sustain: 0.14, type: 'triangle', overtone: 0.18, gain: 0.12 },
    ok: { notes: [659.25, 880], step: 0.085, sustain: 0.18, type: 'sine', overtone: 0.2, gain: 0.12 },
    celebrate: { notes: [523.25, 659.25, 783.99, 1046.5, 1318.51], step: 0.095, sustain: 0.26, type: 'triangle', overtone: 0.24, gain: 0.15 },
    slash: { notes: [1200, 300, 180], step: 0.06, sustain: 0.12, type: 'sawtooth', overtone: 0, gain: 0.13 },
    crack: { notes: [160, 110, 90], step: 0.1, sustain: 0.14, type: 'square', overtone: 0, gain: 0.12 },
    soft: { notes: [523.25, 659.25], step: 0.11, sustain: 0.22, type: 'sine', overtone: 0.16, gain: 0.09 }
  };

  function createAudio(options) {
    const opts = options || {};
    let ctx = null;
    let enabled = opts.enabled !== false;
    let unlocked = false;

    function ensureContext() {
      if (ctx) return ctx;
      const Ctor = global.AudioContext || global.webkitAudioContext;
      if (!Ctor) return null;
      try {
        ctx = new Ctor();
      } catch (_) {
        ctx = null;
      }
      return ctx;
    }

    /** 浏览器要求用户交互后才能播放，这里做一次解锁 */
    function unlock() {
      const context = ensureContext();
      if (!context) return false;
      if (context.state === 'suspended') {
        context.resume().catch(() => {});
      }
      unlocked = true;
      return true;
    }

    function playNote(context, freq, startTime, duration, waveType, peakGain) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = waveType;
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.01);
    }

    /**
     * 播放一个提示音。
     * @returns {boolean} 是否真的排入了播放
     */
    function play(cue) {
      if (!enabled) return false;
      const def = CUES[cue];
      if (!def) return false;
      const context = ensureContext();
      if (!context) return false;
      if (context.state === 'suspended') {
        context.resume().catch(() => {});
      }

      try {
        // 宽频瞬态更接近玻璃脆裂与钢刃挥动，避免生硬方波音。
        if ((cue === 'crack' || cue === 'slash') && context.createBuffer && context.createBiquadFilter) {
          const noise = (delay, duration, level, frequency, filterType) => {
            const start = context.currentTime + delay;
            const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
            const samples = buffer.getChannelData(0);
            for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
            const source = context.createBufferSource();
            const filter = context.createBiquadFilter();
            const gain = context.createGain();
            source.buffer = buffer;
            filter.type = filterType;
            filter.frequency.setValueAtTime(frequency, start);
            filter.frequency.exponentialRampToValueAtTime(Math.max(90, frequency * 0.25), start + duration);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(level, start + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
            source.connect(filter);
            filter.connect(gain);
            gain.connect(context.destination);
            source.start(start);
            source.stop(start + duration);
          };
          if (cue === 'crack') {
            noise(0.01, 0.075, 0.18, 3400, 'highpass');
            noise(0.055, 0.14, 0.12, 5200, 'highpass');
            noise(0.16, 0.36, 0.07, 7500, 'bandpass');
          } else {
            noise(0.12, 0.35, 0.05, 500, 'bandpass');
            noise(1.86, 0.42, 0.17, 1700, 'bandpass');
            noise(2.18, 0.14, 0.11, 180, 'lowpass');
          }
          return true;
        }

        let cursor = context.currentTime + 0.01;
        const sustain = def.sustain || def.step * 1.1;
        for (const freq of def.notes) {
          playNote(context, freq, cursor, sustain, def.type, def.gain);
          if (def.overtone > 0) {
            playNote(context, freq * 2, cursor, sustain * 0.72, 'sine', def.gain * def.overtone);
          }
          cursor += def.step;
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    function setEnabled(value) {
      enabled = Boolean(value);
    }

    function isEnabled() {
      return enabled;
    }

    function suspend() {
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    }

    function dispose() {
      enabled = false;
      if (ctx) {
        try {
          ctx.close();
        } catch (_) {
          /* 忽略 */
        }
        ctx = null;
      }
    }

    return {
      CUES,
      play,
      unlock,
      setEnabled,
      isEnabled,
      suspend,
      dispose,
      get unlocked() {
        return unlocked;
      }
    };
  }

  global.DeskBuddy = global.DeskBuddy || {};
  global.DeskBuddy.audio = { createAudio, CUES };
  if (typeof module !== 'undefined' && module.exports) module.exports = { createAudio, CUES };
})(typeof globalThis !== 'undefined' ? globalThis : this);
