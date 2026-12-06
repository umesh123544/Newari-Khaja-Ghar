export interface NepaliSubtitleEvent {
  nepali: string;
  roman: string;
  speaker: string;
  id: number;
}

type SubtitleListener = (event: NepaliSubtitleEvent) => void;
type VoiceStatusListener = (errorMsg: string | null) => void;

interface SpeakerVoiceProfile {
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  style: string;
}

function getSpeakerProfile(speaker: string): SpeakerVoiceProfile {
  const s = speaker.toLowerCase();
  if (s.includes('radio')) {
    return {
      voiceName: 'Kore',
      style:
        'Crisp, authoritative yet warm classic Nepali radio news anchor delivering Samachar clearly and naturally.',
    };
  }
  if (s.includes('kaji')) {
    return {
      voiceName: 'Charon',
      style:
        'Warm, cheerful middle-aged Nepali shopkeeper speaking natural Kathmandu Nepali with welcoming hospitality.',
    };
  }
  if (s.includes('srijana') || s.includes('maya')) {
    return {
      voiceName: 'Kore',
      style:
        'Friendly young Nepali woman speaking natural Kathmandu Nepali warmly at a local khaja shop.',
    };
  }
  if (s.includes('baje')) {
    return {
      voiceName: 'Fenrir',
      style:
        'Kind, gentle elderly Nepali grandfather speaking naturally and warmly in Nepali.',
    };
  }
  if (s.includes('sahuji')) {
    return {
      voiceName: 'Fenrir',
      style:
        'Polite, confident Nepali merchant speaking natural conversational Nepali.',
    };
  }
  return {
    voiceName: 'Puck',
    style:
      'Friendly everyday Nepali customer speaking natural Kathmandu Nepali at a lively street food counter.',
  };
}

class NepaliAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxMuted = false;
  private voiceMuted = false;
  private musicMuted = false;
  private musicPlaying = false;
  private wantFolkMusic = false;
  private musicTimer: number | null = null;
  private musicMasterGain: GainNode | null = null;
  private lastSpeechAt = 0;
  private subtitleId = 0;
  private speechSeq = 0;
  private listeners = new Set<SubtitleListener>();
  private voiceErrorListeners = new Set<VoiceStatusListener>();

  // Gemini Natural AI TTS playback & cache
  private ttsCache = new Map<string, string>();
  private decodedBufferCache = new Map<string, AudioBuffer>();
  private ttsInFlight = new Map<string, Promise<string | null>>();
  private activeAudioEl: HTMLAudioElement | null = null;
  private activeBufferSource: AudioBufferSourceNode | null = null;
  private isVoicePlaying = false;
  private voiceInFlightPriority = false;
  private speechQueue: {
    speaker: string;
    nepali: string;
    roman: string;
    profile: SpeakerVoiceProfile;
    cacheKey: string;
    audioPromise: Promise<string | null>;
  }[] = [];
  private isQueuedVoiceActive = false;
  private pendingBlockedClip: {
    base64Audio: string;
    cacheKey: string;
    onEnded?: () => void;
  } | null = null;

  // Continuous natural frying oil sizzle nodes
  private sizzleActive = false;
  private sizzleSource: AudioBufferSourceNode | null = null;
  private sizzleGain: GainNode | null = null;

  // Gentle outdoor rain patter ambiance
  private rainActive = false;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const handleGestureUnlock = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', handleGestureUnlock, { passive: true, capture: true });
      window.addEventListener('touchstart', handleGestureUnlock, { passive: true, capture: true });
      window.addEventListener('keydown', handleGestureUnlock, { passive: true, capture: true });
    }
  }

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
      void this.ctx
        .resume()
        .then(() => {
          this.flushPendingBlockedClip();
          if (this.wantFolkMusic && !this.musicPlaying && !this.musicMuted) {
            this.startFolkMusic();
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  private unlockedOnce = false;

  public unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.unlockedOnce) {
      try {
        const silentBuf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ctx.destination);
        src.start(0);
        this.unlockedOnce = true;
      } catch {
        // ignore
      }
    }
    if (ctx.state === 'running') {
      this.flushPendingBlockedClip();
      if (this.wantFolkMusic && !this.musicPlaying && !this.musicMuted) {
        this.startFolkMusic();
      }
    }
  }

  private flushPendingBlockedClip() {
    if (!this.pendingBlockedClip || this.voiceMuted || !this.ctx || this.ctx.state !== 'running') {
      return;
    }
    const clip = this.pendingBlockedClip;
    this.pendingBlockedClip = null;
    void this.playBase64Wav(clip.base64Audio, clip.cacheKey, clip.onEnded);
  }

  private updateMusicDucking(speaking: boolean) {
    if (!this.musicMasterGain || !this.ctx) return;
    const target = speaking ? 0.24 : 1.0;
    try {
      this.musicMasterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    } catch {
      // ignore
    }
  }

  public setMuted(sfxMuted: boolean, voiceMuted: boolean, musicMuted = sfxMuted) {
    this.sfxMuted = sfxMuted;
    this.voiceMuted = voiceMuted;
    this.musicMuted = musicMuted;
    if (sfxMuted) {
      this.setCookingSizzle(false);
      this.setRainAmbiance(false);
    }
    if (musicMuted && this.musicPlaying) {
      this.stopFolkMusic();
    }
    if (voiceMuted) {
      this.pendingBlockedClip = null;
      this.speechQueue = [];
      this.isQueuedVoiceActive = false;
      this.stopActiveVoice();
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

  public subscribeVoiceError(fn: VoiceStatusListener): () => void {
    this.voiceErrorListeners.add(fn);
    return () => {
      this.voiceErrorListeners.delete(fn);
    };
  }

  private notifyVoiceError(msg: string | null) {
    this.voiceErrorListeners.forEach((fn) => fn(msg));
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

  private stopActiveVoice() {
    this.isVoicePlaying = false;
    this.voiceInFlightPriority = false;
    this.isQueuedVoiceActive = false;
    this.updateMusicDucking(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.activeBufferSource) {
      try {
        this.activeBufferSource.onended = null;
        this.activeBufferSource.stop();
        this.activeBufferSource.disconnect();
      } catch {
        // ignore
      }
      this.activeBufferSource = null;
    }
    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.pause();
        this.activeAudioEl.src = '';
      } catch {
        // ignore
      }
      this.activeAudioEl = null;
    }
  }

  private speakFallbackBrowserVoice(
    nepali: string,
    roman: string,
    speaker: string,
    onEnded?: () => void
  ) {
    if (
      this.voiceMuted ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      onEnded?.();
      return;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const voices = synth.getVoices();
      const nepaliVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ne'));
      const hindiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
      const indianEnVoice = voices.find((v) => v.lang.toLowerCase().includes('in'));
      const pickedVoice = nepaliVoice ?? hindiVoice ?? indianEnVoice ?? null;
      const textToSpeak = nepaliVoice || hindiVoice ? nepali : roman;
      const utter = new SpeechSynthesisUtterance(textToSpeak);
      if (pickedVoice) {
        utter.voice = pickedVoice;
        utter.lang = pickedVoice.lang;
      } else {
        utter.lang = 'ne-NP';
      }
      const s = speaker.toLowerCase();
      utter.pitch = s.includes('srijana') || s.includes('maya') ? 1.15 : s.includes('baje') ? 0.88 : 1.0;
      utter.rate = 0.96;
      utter.volume = 0.9;
      this.isVoicePlaying = true;
      this.updateMusicDucking(true);
      const done = () => {
        this.isVoicePlaying = false;
        this.updateMusicDucking(false);
        onEnded?.();
      };
      utter.onend = done;
      utter.onerror = done;
      synth.speak(utter);
    } catch {
      this.isVoicePlaying = false;
      this.updateMusicDucking(false);
      onEnded?.();
    }
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = window.atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private async fetchGeminiTts(
    text: string,
    profile: SpeakerVoiceProfile
  ): Promise<string | null> {
    const cacheKey = `${profile.voiceName}::${text}`;
    const existing = this.ttsCache.get(cacheKey);
    if (existing) return existing;

    const inflight = this.ttsInFlight.get(cacheKey);
    if (inflight) return inflight;

    const task = (async () => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName: profile.voiceName,
            style: profile.style,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          audioBase64?: string;
          error?: string;
        };
        if (!res.ok || !data.audioBase64) {
          this.notifyVoiceError(
            data.error ?? `AI Voice unavailable (${res.status}).`
          );
          return null;
        }
        this.notifyVoiceError(null);
        if (this.ttsCache.size >= 80) {
          const oldest = this.ttsCache.keys().next().value;
          if (oldest) {
            this.ttsCache.delete(oldest);
            this.decodedBufferCache.delete(oldest);
          }
        }
        this.ttsCache.set(cacheKey, data.audioBase64);
        return data.audioBase64;
      } catch {
        this.notifyVoiceError('Could not connect to AI Voice server.');
        return null;
      } finally {
        this.ttsInFlight.delete(cacheKey);
      }
    })();

    this.ttsInFlight.set(cacheKey, task);
    return task;
  }

  private async playBase64Wav(
    base64Audio: string,
    cacheKey: string,
    onEnded?: () => void
  ) {
    if (this.voiceMuted || typeof window === 'undefined') {
      onEnded?.();
      return;
    }
    this.stopActiveVoice();

    const ctx = this.ensureContext();
    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        if ((ctx.state as string) !== 'running') {
          this.pendingBlockedClip = { base64Audio, cacheKey, onEnded };
          return;
        }

        let audioBuffer = this.decodedBufferCache.get(cacheKey);
        if (!audioBuffer) {
          const rawBuf = this.base64ToArrayBuffer(base64Audio);
          audioBuffer = await ctx.decodeAudioData(rawBuf);
          this.decodedBufferCache.set(cacheKey, audioBuffer);
        }

        if (this.voiceMuted) {
          onEnded?.();
          return;
        }

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0.96, ctx.currentTime);
        const src = ctx.createBufferSource();
        src.buffer = audioBuffer;
        src.connect(gainNode);
        gainNode.connect(ctx.destination);

        this.activeBufferSource = src;
        this.isVoicePlaying = true;
        this.updateMusicDucking(true);
        src.onended = () => {
          if (this.activeBufferSource === src) {
            this.activeBufferSource = null;
            this.isVoicePlaying = false;
            this.updateMusicDucking(false);
          }
          try {
            gainNode.disconnect();
          } catch {
            // ignore
          }
          onEnded?.();
        };
        src.start(0);
        return;
      } catch {
        // Fallback to HTMLAudioElement below if Web Audio decoding fails
      }
    }

    const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
    audio.volume = 0.94;
    this.isVoicePlaying = true;
    this.updateMusicDucking(true);
    const handleFinish = () => {
      if (this.activeAudioEl === audio) {
        this.activeAudioEl = null;
        this.isVoicePlaying = false;
        this.updateMusicDucking(false);
      }
      onEnded?.();
    };
    audio.addEventListener('ended', handleFinish, { once: true });
    audio.addEventListener('error', handleFinish, { once: true });
    this.activeAudioEl = audio;
    audio.play().catch(() => {
      if (this.activeAudioEl === audio) {
        this.activeAudioEl = null;
        this.isVoicePlaying = false;
        this.updateMusicDucking(false);
      }
      this.pendingBlockedClip = { base64Audio, cacheKey, onEnded };
      onEnded?.();
    });
  }

  public prewarmNepali(speaker: string, nepali: string) {
    if (this.voiceMuted || typeof window === 'undefined' || !nepali.trim()) return;
    const profile = getSpeakerProfile(speaker);
    void this.fetchGeminiTts(nepali, profile);
  }

  private drainSpeechQueue() {
    if (
      this.voiceMuted ||
      this.isVoicePlaying ||
      this.voiceInFlightPriority ||
      this.isQueuedVoiceActive
    ) {
      return;
    }
    const nextItem = this.speechQueue.shift();
    if (!nextItem) return;

    this.isQueuedVoiceActive = true;
    const seq = ++this.speechSeq;
    this.lastSpeechAt = Date.now();
    this.emitSubtitle(nextItem.speaker, nextItem.nepali, nextItem.roman);

    void nextItem.audioPromise.then((base64Audio) => {
      if (this.voiceMuted || seq !== this.speechSeq) {
        this.isQueuedVoiceActive = false;
        this.drainSpeechQueue();
        return;
      }
      const onFinish = () => {
        if (seq === this.speechSeq) {
          this.isQueuedVoiceActive = false;
          this.drainSpeechQueue();
        }
      };
      if (!base64Audio) {
        this.speakFallbackBrowserVoice(
          nextItem.nepali,
          nextItem.roman,
          nextItem.speaker,
          onFinish
        );
        return;
      }
      void this.playBase64Wav(base64Audio, nextItem.cacheKey, onFinish);
    });
  }

  public speakNepali(
    speaker: string,
    nepali: string,
    roman: string,
    options?: { priority?: boolean; queue?: boolean; pitch?: number; rate?: number }
  ) {
    this.emitSubtitle(speaker, nepali, roman);

    if (this.voiceMuted || typeof window === 'undefined') return;

    const now = Date.now();
    const isPriority = Boolean(options?.priority);
    const shouldQueue = Boolean(options?.queue);
    const profile = getSpeakerProfile(speaker);
    const cacheKey = `${profile.voiceName}::${nepali}`;

    if (shouldQueue && !isPriority) {
      const alreadyQueued = this.speechQueue.some(
        (item) => item.speaker === speaker && item.nepali === nepali
      );
      if (!alreadyQueued) {
        if (this.speechQueue.length >= 4) {
          this.speechQueue.shift();
        }
        this.speechQueue.push({
          speaker,
          nepali,
          roman,
          profile,
          cacheKey,
          audioPromise: this.fetchGeminiTts(nepali, profile),
        });
      }
      this.drainSpeechQueue();
      return;
    }

    // Check cooldown & active speech BEFORE incrementing speechSeq so skipped lines never cancel active speech
    if (!isPriority) {
      if (
        this.isVoicePlaying ||
        this.voiceInFlightPriority ||
        this.isQueuedVoiceActive ||
        now - this.lastSpeechAt < 2200
      ) {
        return;
      }
    } else {
      this.speechQueue = [];
      this.stopActiveVoice();
      this.voiceInFlightPriority = true;
    }

    this.lastSpeechAt = now;
    const seq = ++this.speechSeq;

    void this.fetchGeminiTts(nepali, profile).then((base64Audio) => {
      if (isPriority && seq === this.speechSeq) {
        this.voiceInFlightPriority = false;
      }
      if (this.voiceMuted || seq !== this.speechSeq) return;
      const onFinish = () => {
        if (seq === this.speechSeq) {
          this.drainSpeechQueue();
        }
      };
      if (!base64Audio) {
        this.speakFallbackBrowserVoice(nepali, roman, speaker, onFinish);
        return;
      }
      void this.playBase64Wav(base64Audio, cacheKey, onFinish);
    });
  }

  public playRadioTune() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Brief analog AM/FM tuning crackle swoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.7;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.22);
    filter.Q.setValueAtTime(2.5, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.08, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // Classic 2-tone Radio bulletin chime
    [659.25, 880].forEach((freq, i) => {
      const t = now + 0.14 + i * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public speakRadioNews(nepali: string, roman: string, onDone?: () => void) {
    this.emitSubtitle('Radio Nepal', nepali, roman);
    if (this.voiceMuted || typeof window === 'undefined') {
      onDone?.();
      return;
    }
    this.stopActiveVoice();
    this.voiceInFlightPriority = true;
    const seq = ++this.speechSeq;
    this.lastSpeechAt = Date.now();

    const profile = getSpeakerProfile('Radio Nepal');
    const cacheKey = `${profile.voiceName}::${nepali}`;
    void this.fetchGeminiTts(nepali, profile).then((base64Audio) => {
      if (seq === this.speechSeq) {
        this.voiceInFlightPriority = false;
      }
      if (this.voiceMuted || seq !== this.speechSeq) {
        onDone?.();
        return;
      }
      if (!base64Audio) {
        this.speakFallbackBrowserVoice(nepali, roman, 'Radio Nepal', onDone);
        return;
      }
      void this.playBase64Wav(base64Audio, cacheKey, onDone);
    });
  }

  public setCookingSizzle(active: boolean) {
    if (typeof window === 'undefined') return;
    const shouldRun = active && !this.sfxMuted;
    if (shouldRun === this.sizzleActive) return;

    if (!shouldRun) {
      this.sizzleActive = false;
      if (this.sizzleGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.sizzleGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
      if (this.sizzleSource) {
        const src = this.sizzleSource;
        this.sizzleSource = null;
        window.setTimeout(() => {
          try {
            src.stop();
          } catch {
            // ignore
          }
        }, 250);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.sizzleActive = true;

    const duration = 2.0;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Warm frying-oil pink crackle noise
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.92 * b0 + white * 0.08;
      b1 = 0.72 * b1 + white * 0.28;
      const pop = Math.random() < 0.0018 ? (Math.random() * 2 - 1) * 1.4 : 0;
      data[i] = Math.max(-1, Math.min(1, (white - b0) * 0.45 + b1 * 0.15 + pop));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2900, ctx.currentTime);
    filter.Q.setValueAtTime(0.85, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.032, ctx.currentTime + 0.25);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.sizzleSource = src;
    this.sizzleGain = gain;
  }

  public setRainAmbiance(active: boolean) {
    if (typeof window === 'undefined') return;
    const shouldRun = active && !this.sfxMuted;
    if (shouldRun === this.rainActive) return;

    if (!shouldRun) {
      this.rainActive = false;
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
      }
      if (this.rainSource) {
        const src = this.rainSource;
        this.rainSource = null;
        window.setTimeout(() => {
          try {
            src.stop();
          } catch {
            // ignore
          }
        }, 450);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.rainActive = true;

    const duration = 2.5;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lp = 0.88 * lp + white * 0.12;
      const drop = Math.random() < 0.0012 ? (Math.random() * 2 - 1) * 0.45 : 0;
      data[i] = Math.max(-1, Math.min(1, lp * 0.65 + drop));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, ctx.currentTime);
    filter.Q.setValueAtTime(0.6, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 0.6);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.rainSource = src;
    this.rainGain = gain;
  }

  public playSizzle() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const pop = Math.random() < 0.01 ? (Math.random() * 2 - 1) * 1.5 : 0;
      data[i] = ((Math.random() * 2 - 1) + pop) * Math.exp(-i / (bufferSize * 0.48));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3100, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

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

  public playLevelUp() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Festive Madal rhythm + Temple Ghanti & Sarangi/Bansuri triumphant arpeggio
    this.triggerMadalBeat(now, 108, 0.17);
    this.triggerMadalBeat(now + 0.14, 150, 0.14);
    this.triggerMadalBeat(now + 0.28, 118, 0.16);

    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      harmonic.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      harmonic.frequency.setValueAtTime(freq * 2, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.25, t);

      osc.connect(gain);
      harmonic.connect(harmGain);
      harmGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      harmonic.start(t);
      osc.stop(t + 0.68);
      harmonic.stop(t + 0.68);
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

  private triggerDhimeBeat(
    when: number,
    kind: 'bass' | 'slap' | 'taa',
    dest: AudioNode,
    fromMusic = false
  ) {
    if (!this.ctx || (fromMusic ? this.musicMuted : this.sfxMuted)) return;

    if (kind === 'taa') {
      // Crisp Newari Bhushyah / Taa brass cymbal shimmer
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.085);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5400, when);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.024, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.085);
      noise.connect(hp);
      hp.connect(g);
      g.connect(dest);
      noise.start(when);
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'bass' ? 'sine' : 'triangle';
    if (kind === 'bass') {
      // Deep resonant Dhime/Madal bass stroke
      osc.frequency.setValueAtTime(128, when);
      osc.frequency.exponentialRampToValueAtTime(52, when + 0.16);
      gain.gain.setValueAtTime(0.085, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
    } else {
      // Crisp Khin / Madal treble tap
      osc.frequency.setValueAtTime(285, when);
      osc.frequency.exponentialRampToValueAtTime(165, when + 0.075);
      gain.gain.setValueAtTime(0.052, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.095);
    }
    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + 0.21);
  }

  public startFolkMusic() {
    this.wantFolkMusic = true;
    if (this.musicPlaying || this.musicMuted || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    if (!this.musicMasterGain) {
      this.musicMasterGain = ctx.createGain();
      this.musicMasterGain.gain.setValueAtTime(
        this.isVoicePlaying || this.voiceInFlightPriority || this.isQueuedVoiceActive
          ? 0.24
          : 1.0,
        ctx.currentTime
      );
      this.musicMasterGain.connect(ctx.destination);
    }
    const masterDest = this.musicMasterGain;

    this.musicPlaying = true;
    // Traditional Newari Folk Melody (Rajamati Kumati / Basanta Kathmandu pentatonic D-E-G-A-C-D motif)
    // Frequencies in Hz (0 = musical rest/hold)
    const rajamatiPhrase: number[] = [
      // Phrase A: "Rajamati kumati..."
      587.33, 659.25, 783.99, 783.99, 880.0, 783.99, 659.25, 0,
      587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0, 0,
      // Phrase B: "Jike wasa..."
      440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 0,
      659.25, 587.33, 523.25, 587.33, 440.0, 392.0, 440.0, 0,
      // Phrase C: High joyful refrain
      783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33, 0,
      659.25, 783.99, 659.25, 587.33, 523.25, 440.0, 587.33, 0,
    ];

    let step = 0;

    const tick = () => {
      if (!this.musicPlaying || this.musicMuted || !this.ctx || this.ctx.state !== 'running') {
        if (this.musicPlaying && this.ctx?.state !== 'running') {
          this.musicPlaying = false;
        }
        return;
      }
      const now = this.ctx.currentTime;
      const freq = rajamatiPhrase[step % rajamatiPhrase.length];

      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        const overtoneGain = this.ctx.createGain();

        // Warm bamboo Bansuri flute tone + soft 2nd harmonic
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.975, now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 0.045);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, now);
        overtoneGain.gain.setValueAtTime(0.18, now);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(5.4, now);
        lfoGain.gain.setValueAtTime(4.2, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1650, now);
        filter.Q.setValueAtTime(0.85, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.052, now + 0.045);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.31);

        osc.connect(filter);
        overtone.connect(overtoneGain);
        overtoneGain.connect(filter);
        filter.connect(gain);
        gain.connect(masterDest);

        osc.start(now);
        overtone.start(now);
        lfo.start(now);
        osc.stop(now + 0.33);
        overtone.stop(now + 0.33);
        lfo.stop(now + 0.33);
      }

      // Traditional 8-beat Newari Dhime / Khin / Taa rhythm
      const beat = step % 8;
      if (beat === 0 || beat === 4) {
        this.triggerDhimeBeat(now, 'bass', masterDest, true);
        this.triggerDhimeBeat(now, 'taa', masterDest, true);
      } else if (beat === 2 || beat === 5 || beat === 7) {
        this.triggerDhimeBeat(now, 'slap', masterDest, true);
      } else if (beat === 6) {
        this.triggerDhimeBeat(now, 'bass', masterDest, true);
      }

      step++;
      this.musicTimer = window.setTimeout(tick, 275);
    };

    tick();
  }

  public stopFolkMusic() {
    this.wantFolkMusic = false;
    this.musicPlaying = false;
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public stopRadio() {
    this.stopFolkMusic();
    this.speechSeq += 1;
    this.stopActiveVoice();
  }

  private getGlottalCurve(): Float32Array<ArrayBuffer> {
    const n = 256;
    const buf = new ArrayBuffer(n * 4);
    const curve = new Float32Array(buf);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + 12) * x * 20 * (Math.PI / 180)) / (Math.PI + 12 * Math.abs(x));
    }
    return curve;
  }

  public playDogBark(fromUserAction = false) {
    if (this.sfxMuted) return;
    const ctx = fromUserAction ? this.ensureContext() : this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const bursts = Math.random() > 0.62 ? [0, 0.2, 0.43] : [0, 0.2];
    const driveCurve = this.getGlottalCurve();
    const baseLevel = fromUserAction ? 0.26 : 0.16;

    bursts.forEach((offset, idx) => {
      const start = now + offset;
      const dur = idx === 1 ? 0.145 : 0.16;
      const pitchJitter = 1 + (Math.random() - 0.5) * 0.08 + (idx === 1 ? 0.07 : idx === 2 ? -0.04 : 0);

      // 1. Asymmetrical glottal vocal fold excitation + chest sub-harmonic + vocal fold rasp LFO
      const glottisMain = ctx.createOscillator();
      const glottisSub = ctx.createOscillator();
      const raspLfo = ctx.createOscillator();
      const raspGain = ctx.createGain();
      const glottisMix = ctx.createGain();
      const shaper = ctx.createWaveShaper();

      glottisMain.type = 'sawtooth';
      glottisMain.frequency.setValueAtTime(175 * pitchJitter, start);
      glottisMain.frequency.exponentialRampToValueAtTime(345 * pitchJitter, start + 0.02);
      glottisMain.frequency.exponentialRampToValueAtTime(195 * pitchJitter, start + 0.08);
      glottisMain.frequency.exponentialRampToValueAtTime(118 * pitchJitter, start + dur);

      glottisSub.type = 'triangle';
      glottisSub.frequency.setValueAtTime(92 * pitchJitter, start);
      glottisSub.frequency.exponentialRampToValueAtTime(172 * pitchJitter, start + 0.02);
      glottisSub.frequency.exponentialRampToValueAtTime(64 * pitchJitter, start + dur);

      raspLfo.type = 'sine';
      raspLfo.frequency.setValueAtTime(38 + Math.random() * 12, start);
      raspGain.gain.setValueAtTime(28, start);
      raspLfo.connect(raspGain);
      raspGain.connect(glottisMain.frequency);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.55, start);

      shaper.curve = driveCurve;
      shaper.oversample = '2x';

      glottisMain.connect(glottisMix);
      glottisSub.connect(subGain);
      subGain.connect(glottisMix);
      glottisMix.connect(shaper);

      // 2. Parallel Canine Vocal-Tract Formant Filters (Chest F1, Snapping Jaw/Mouth F2, Nasal Bite F3)
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(420 * pitchJitter, start);
      f1.frequency.exponentialRampToValueAtTime(310, start + dur);
      f1.Q.setValueAtTime(2.6, start);

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(1160 * pitchJitter, start);
      f2.frequency.exponentialRampToValueAtTime(590, start + dur);
      f2.Q.setValueAtTime(3.0, start);

      const f3 = ctx.createBiquadFilter();
      f3.type = 'bandpass';
      f3.frequency.setValueAtTime(2150, start);
      f3.Q.setValueAtTime(2.2, start);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.75, start);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.95, start);
      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.28, start);

      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0.0001, start);
      envGain.gain.exponentialRampToValueAtTime(baseLevel, start + 0.016);
      envGain.gain.setValueAtTime(baseLevel * 0.85, start + 0.045);
      envGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      shaper.connect(f1);
      shaper.connect(f2);
      shaper.connect(f3);
      f1.connect(g1);
      f2.connect(g2);
      f3.connect(g3);
      g1.connect(envGain);
      g2.connect(envGain);
      g3.connect(envGain);
      envGain.connect(ctx.destination);

      glottisMain.start(start);
      glottisSub.start(start);
      raspLfo.start(start);
      glottisMain.stop(start + dur + 0.01);
      glottisSub.stop(start + dur + 0.01);
      raspLfo.stop(start + dur + 0.01);

      // 3. Natural Breath Transient & Trailing Exhale Puff (the realistic "B-"/"H-" air push)
      const noiseLen = Math.floor(ctx.sampleRate * (dur + 0.02));
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < noiseLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.12 * white) / 1.12;
        data[i] = lastOut * 2.4;
      }
      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = noiseBuf;

      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.setValueAtTime(1450, start);
      breathFilter.frequency.exponentialRampToValueAtTime(480, start + dur);
      breathFilter.Q.setValueAtTime(1.5, start);

      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.0001, start);
      breathGain.gain.exponentialRampToValueAtTime(baseLevel * 0.45, start + 0.009);
      breathGain.gain.exponentialRampToValueAtTime(baseLevel * 0.14, start + 0.055);
      breathGain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.015);

      breathSrc.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(ctx.destination);
      breathSrc.start(start);
      breathSrc.stop(start + dur + 0.02);
    });
  }
}

export const nepaliAudio = new NepaliAudioEngine();
