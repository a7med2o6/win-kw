// Web Audio API Sound Synthesizer for Lucky Draw Wheel
class SoundManager {
  constructor() {
    this.audioCtx = null;
    this.muted = false;
    this.soundStyle = 'fanfare'; // 'fanfare', 'applause', 'chimes'
    
    // Drumroll / Tension Loop State
    this.drumInterval = null;
    this.isSpinningSoundActive = false;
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

  setSoundStyle(style) {
    this.soundStyle = style;
  }

  // Start suspenseful drumroll sound during spin
  startSpinDrumroll() {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    this.stopSpinDrumroll();
    this.isSpinningSoundActive = true;

    let beatCount = 0;
    this.drumInterval = setInterval(() => {
      if (!this.isSpinningSoundActive) return;
      try {
        beatCount++;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();

        // Low snare/tympani frequency pulse with rising tension
        const baseFreq = 80 + (beatCount % 4) * 15;
        osc.type = beatCount % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(baseFreq, this.audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(30, this.audioCtx.currentTime + 0.08);

        gain.gain.setValueAtTime(0.28, this.audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.085);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);

        osc.start();
        osc.stop(this.audioCtx.currentTime + 0.09);
      } catch (e) {}
    }, 110);
  }

  stopSpinDrumroll() {
    this.isSpinningSoundActive = false;
    if (this.drumInterval) {
      clearInterval(this.drumInterval);
      this.drumInterval = null;
    }
  }

  // Play realistic tick sound when wheel segment passes needle
  playTick(velocityRatio = 1.0) {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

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

  // Play victory fanfare sound based on user preference
  playWinFanfare(customStyle = null) {
    this.stopSpinDrumroll();
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    const style = customStyle || this.soundStyle;

    if (style === 'applause') {
      this.playApplauseSound();
    } else if (style === 'chimes') {
      this.playChimesSound();
    } else {
      this.playFanfareSound();
    }
  }

  playFanfareSound() {
    const notes = [
      { note: 523.25, duration: 0.18, delay: 0 },     // C5
      { note: 659.25, duration: 0.18, delay: 0.16 },  // E5
      { note: 783.99, duration: 0.18, delay: 0.32 },  // G5
      { note: 1046.50, duration: 0.65, delay: 0.48 }  // C6
    ];

    notes.forEach(({ note, duration, delay }) => {
      setTimeout(() => {
        try {
          if (!this.audioCtx) return;
          const osc = this.audioCtx.createOscillator();
          const gain = this.audioCtx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(note, this.audioCtx.currentTime);

          gain.gain.setValueAtTime(0.45, this.audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);

          osc.connect(gain);
          gain.connect(this.audioCtx.destination);

          osc.start();
          osc.stop(this.audioCtx.currentTime + duration);
        } catch (e) {}
      }, delay * 1000);
    });
  }

  playChimesSound() {
    const chimes = [587.33, 739.99, 880.00, 1174.66, 1479.98, 1760.00];
    chimes.forEach((freq, index) => {
      setTimeout(() => {
        try {
          if (!this.audioCtx) return;
          const osc = this.audioCtx.createOscillator();
          const gain = this.audioCtx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);

          gain.gain.setValueAtTime(0.35, this.audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.65);

          osc.connect(gain);
          gain.connect(this.audioCtx.destination);

          osc.start();
          osc.stop(this.audioCtx.currentTime + 0.7);
        } catch (e) {}
      }, index * 90);
    });
  }

  playApplauseSound() {
    try {
      const bufferSize = this.audioCtx.sampleRate * 2.0; // 2.0 sec applause
      const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.audioCtx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;

      const gain = this.audioCtx.createGain();
      gain.gain.setValueAtTime(0.05, this.audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.4, this.audioCtx.currentTime + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 1.95);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);

      noise.start();
      noise.stop(this.audioCtx.currentTime + 2.0);
    } catch (e) {
      console.warn('Applause sound error:', e);
    }
  }

  // Timer game second tick
  playTimerTick(isHigh = false) {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(isHigh ? 900 : 600, this.audioCtx.currentTime);

      gain.gain.setValueAtTime(0.18, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.045);
    } catch (e) {}
  }

  // Timer stop buzzer
  playStopBuzzer(isWin = false) {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = isWin ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isWin ? 880 : 350, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(isWin ? 1320 : 220, this.audioCtx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.16);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.17);
    } catch (e) {}
  }
}

export const soundManager = new SoundManager();
