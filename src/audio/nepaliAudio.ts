export interface NepaliSubtitleEvent {
  nepali: string;
  roman: string;
  speaker: string;
  id: number;
}

type SubtitleListener = (event: NepaliSubtitleEvent) => void;

class NepaliAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxMuted = false;
  private voiceMuted = false;
  private musicPlaying = false;
  private musicTimer: number | null = null;
  private lastSpeechAt = 0;
  private subtitleId = 0;
  private listeners = new Set<SubtitleListener>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(sfxMuted: boolean, voiceMuted: boolean) {
    this.sfxMuted = sfxMuted;
    this.voiceMuted = voiceMuted;
    if (sfxMuted && this.musicPlaying) {
      this.stopFolkMusic();
    }
    if (voiceMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public isSfxMuted() {
    return this.sfxMuted;
  }

  public isVoiceMuted() {
    return this.voiceMuted;
  }

  public subscribeSubtitles(fn: SubtitleListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emitSubtitle(speaker: string, nepali: string, roman: string) {
    const evt: NepaliSubtitleEvent = {
      id: ++this.subtitleId,
      speaker,
      nepali,
      roman,
    };
    this.listeners.forEach((fn) => fn(evt));
  }

  public speakNepali(
    speaker: string,
    nepali: string,
    roman: string,
    options?: { priority?: boolean; pitch?: number; rate?: number }
  ) {
    this.emitSubtitle(speaker, nepali, roman);

    if (this.voiceMuted || typeof window === 'undefined') return;

    const now = Date.now();
    if (!options?.priority && now - this.lastSpeechAt < 2300) {
      return;
    }
    this.lastSpeechAt = now;

    // Gentle melodic Nepali vocal chime cue so voice feedback always feels alive
    if (!this.sfxMuted) {
      this.playVocalCadence(options?.pitch ?? 1.0);
    }

    if ('speechSynthesis' in window) {
      try {
        if (options?.priority) {
          window.speechSynthesis.cancel();
        } else if (window.speechSynthesis.speaking) {
          return;
        }
        const utter = new SpeechSynthesisUtterance(nepali);
        const voices = window.speechSynthesis.getVoices();
        const nepaliVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('ne')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
          voices.find((v) => v.lang.toLowerCase().includes('in'));

        if (nepaliVoice) {
          utter.voice = nepaliVoice;
          utter.lang = nepaliVoice.lang;
        } else {
          utter.lang = 'ne-NP';
          // Fallback roman text if no Devanagari speech voice exists
          utter.text = roman;
        }
        utter.rate = options?.rate ?? 1.02;
        utter.pitch = options?.pitch ?? 1.05;
        utter.volume = 0.85;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore browser speech synthesis restrictions silently
      }
    }
  }

  private playVocalCadence(pitchScale = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const notes = [392 * pitchScale, 440 * pitchScale, 523.25 * pitchScale];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.035, now + idx * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.15);
    });
  }

  public playSizzle() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Short filtered noise burst for hot tawa sizzle
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Subtle wooden tap
    const tap = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tap.type = 'triangle';
    tap.frequency.setValueAtTime(210, now);
    tap.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    tapGain.gain.setValueAtTime(0.09, now);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    tap.connect(tapGain);
    tapGain.connect(ctx.destination);
    tap.start(now);
    tap.stop(now + 0.095);
  }

  public playDishReady() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Warm brass kansa bell chime
    const freqs = [880, 1318.5];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      gain.gain.setValueAtTime(0.001, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.04 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.38);
    });
  }

  public playCoinEarned(amount = 100) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const steps = amount >= 250 ? [1318.5, 1567.98, 2093] : [1318.5, 1760];
    steps.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.065 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.25);
    });
  }

  public playShopUpgrade() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Madal bass thump + celebratory Ghanti bell chord
    this.triggerMadalBeat(now, 115, 0.16);
    this.triggerMadalBeat(now + 0.14, 155, 0.13);

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.1, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.46);
    });
  }

  public playCustomerArrive() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playIngredientDrop() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playCashRegister() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    // Wooden Galla drawer slide + crisp bell
    this.triggerMadalBeat(now, 160, 0.09);
    [1318.5, 1975.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.04 + idx * 0.05);
      gain.gain.setValueAtTime(0.001, now + 0.04 + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.05 + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28 + idx * 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.04 + idx * 0.05);
      osc.stop(now + 0.3 + idx * 0.05);
    });
  }

  public playCustomerAngry() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    this.triggerMadalBeat(now, 88, 0.14);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.28);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playDayComplete() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    // Nepali pentatonic Mangaldhun phrase (Sa Re Ga Pa Dha Sa)
    const melody = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    melody.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.095;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.1, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);
    });
    this.triggerMadalBeat(now, 110, 0.14);
    this.triggerMadalBeat(now + 0.28, 145, 0.12);
  }

  private triggerMadalBeat(when: number, startFreq: number, volume: number) {
    if (!this.ctx || this.sfxMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, when);
    osc.frequency.exponentialRampToValueAtTime(48, when + 0.14);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(when);
    osc.stop(when + 0.19);
  }

  public startFolkMusic() {
    if (this.musicPlaying || this.sfxMuted || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicPlaying = true;
    // Gentle Resham Firiri / Nepali pentatonic Bansuri & soft Madal loop
    const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 440.0];
    let step = 0;

    const tick = () => {
      if (!this.musicPlaying || this.sfxMuted || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Soft Bansuri flute note every 2 steps or alternating
      if (step % 2 === 0 || step % 7 === 0) {
        const freq = scale[step % scale.length];
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1100, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.022, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.55);
      }

      // Soft Madal pulse on 8-beat Jhyaure groove
      const beat = step % 8;
      if (beat === 0) {
        this.triggerMadalBeat(now, 105, 0.045);
      } else if (beat === 3 || beat === 6) {
        this.triggerMadalBeat(now, 148, 0.032);
      }

      step++;
      this.musicTimer = window.setTimeout(tick, 340);
    };

    tick();
  }

  public stopFolkMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playDogBark(fromUserAction = false) {
    if (this.sfxMuted) return;
    const ctx = fromUserAction ? this.ensureContext() : this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const bursts = [0, 0.19];

    bursts.forEach((offset, idx) => {
      const start = now + offset;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      const pitchScale = idx === 0 ? 1.0 : 1.08;
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(215 * pitchScale, start);
      osc1.frequency.exponentialRampToValueAtTime(345 * pitchScale, start + 0.025);
      osc1.frequency.exponentialRampToValueAtTime(135 * pitchScale, start + 0.115);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(160 * pitchScale, start);
      osc2.frequency.exponentialRampToValueAtTime(255 * pitchScale, start + 0.025);
      osc2.frequency.exponentialRampToValueAtTime(105 * pitchScale, start + 0.115);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680, start);
      filter.Q.setValueAtTime(2.0, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(fromUserAction ? 0.11 : 0.075, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.14);
      osc2.stop(start + 0.14);

      // Short breathy throat puff
      const bufferSize = Math.floor(ctx.sampleRate * 0.07);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(950, start);
      noiseFilter.Q.setValueAtTime(1.4, start);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(fromUserAction ? 0.065 : 0.04, start);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(start);
    });
  }
}

export const nepaliAudio = new NepaliAudioEngine();
