// Web Audio API Sound Synthesizer for Lucky Draw Wheel
class SoundManager {
  constructor() {
    this.audioCtx = null;
    this.muted = false;
  }

  init() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // Play realistic tick sound when wheel segment passes needle
  playTick(velocityRatio = 1.0) {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      // Higher pitch & click duration based on velocity
      const freq = 450 + Math.random() * 80 + velocityRatio * 200;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, this.audioCtx.currentTime + 0.03);

      gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.03);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.035);
    } catch (e) {
      console.warn('Audio tick error:', e);
    }
  }

  // Play victory fanfare melody
  playWinFanfare() {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    const notes = [
      { note: 523.25, duration: 0.15, delay: 0 },     // C5
      { note: 659.25, duration: 0.15, delay: 0.15 },  // E5
      { note: 783.99, duration: 0.15, delay: 0.3 },   // G5
      { note: 1046.50, duration: 0.45, delay: 0.45 }  // C6
    ];

    notes.forEach(({ note, duration, delay }) => {
      setTimeout(() => {
        try {
          const osc = this.audioCtx.createOscillator();
          const gain = this.audioCtx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(note, this.audioCtx.currentTime);

          gain.gain.setValueAtTime(0.4, this.audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);

          osc.connect(gain);
          gain.connect(this.audioCtx.destination);

          osc.start();
          osc.stop(this.audioCtx.currentTime + duration);
        } catch (e) {
          console.warn('Fanfare sound error:', e);
        }
      }, delay * 1000);
    });
  }
}

export const soundManager = new SoundManager();
