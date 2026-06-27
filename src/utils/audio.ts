// Web Audio API Sound Synthesizer for Raffle App
// Safe to call even if audio is blocked or unsupported - will fail gracefully

let audioCtx: AudioContext | null = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Play a high-pitched "tick" sound when entries scroll past
 */
export function playTick() {
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.08);

    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch (e) {
    // Graceful catch for blocked audio or missing browser support
  }
}

/**
 * Play a low drumroll sound
 */
export function playDrumroll(duration: number = 3) {
  try {
    const ctx = getAudioContext();
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Generate white noise for the drumroll
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = ctx.createBufferSource();
    noiseNode.buffer = buffer;

    // Filter to make it sound like a snare/drum
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 180;
    filter.Q.value = 2.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0, ctx.currentTime);
    // Fade in drumroll, then vibrate
    gain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.5);
    
    // Add rapid amplitude modulation to simulate rolling
    const modulationOsc = ctx.createOscillator();
    modulationOsc.frequency.value = 16; // 16Hz roll speed
    const modulationGain = ctx.createGain();
    modulationGain.gain.value = 0.04;

    modulationOsc.connect(modulationGain);
    // Connect mod source to the gain node's gain parameter
    modulationGain.connect(gain.gain);

    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    modulationOsc.start();
    noiseNode.start();

    // Clean up
    setTimeout(() => {
      try {
        noiseNode.stop();
        modulationOsc.stop();
      } catch (err) {}
    }, duration * 1000);

    return {
      stop: () => {
        try {
          gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
          setTimeout(() => {
            try {
              noiseNode.stop();
              modulationOsc.stop();
            } catch (err) {}
          }, 150);
        } catch (e) {}
      }
    };
  } catch (e) {
    return { stop: () => {} };
  }
}

/**
 * Play a majestic win fanfare
 */
export function playWinFanfare() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, volume: number = 0.06) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(volume, start);
      gain.gain.setValueAtTime(volume, start + duration - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + duration);
    };

    // Triumphant chord progression (C major arpeggio / fanfare)
    // Notes: C4 (261.63), E4 (329.63), G4 (392.00), C5 (523.25)
    playTone(261.63, now, 0.15);
    playTone(329.63, now + 0.15, 0.15);
    playTone(392.00, now + 0.30, 0.15);
    playTone(523.25, now + 0.45, 0.60, 0.08);
    playTone(659.25, now + 0.45, 0.60, 0.04); // Overtones to make it richer
  } catch (e) {
    // Fail gracefully
  }
}
