const TITLE_MUSIC_URL = '/assets/aistudio/newari-song_WnIioGpA_e68461af.mp3';
const TITLE_MUSIC_VOLUME = 0.58;
const TITLE_MUSIC_DUCK_VOLUME = 0.18;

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
  private titleAudio: HTMLAudioElement | null = null;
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
  private wantRainAmbiance = false;
  private rainActive = false;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainStopTimer: number | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const handleGestureUnlock = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', handleGestureUnlock, { passive: true, capture: true });
      window.addEventListener('touchstart', handleGestureUnlock, { passive: true, capture: true });
      window.addEventListener('keydown', handleGestureUnlock, { passive: true, capture: true });
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            if (this.titleAudio && !this.titleAudio.paused) {
              this.titleAudio.pause();
              this.musicPlaying = false;
            }
            if (this.rainActive) {
              const keepWant = this.wantRainAmbiance;
              this.stopRainNodesOnly();
              this.wantRainAmbiance = keepWant;
            }
          } else {
            if (this.wantFolkMusic && !this.musicMuted) {
              this.startFolkMusic();
            }
            if (this.wantRainAmbiance && !this.rainActive && !this.sfxMuted) {
              this.setRainAmbiance(true);
            }
          }
        });
      }
    }
  }

  private getOrCreateTitleAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.titleAudio) {
      const audio = new Audio(TITLE_MUSIC_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = TITLE_MUSIC_VOLUME;
      audio.addEventListener('ended', () => {
        if (this.wantFolkMusic && !this.musicMuted) {
          audio.currentTime = 0;
          void audio.play().catch(() => {});
        }
      });
      this.titleAudio = audio;
    }
    return this.titleAudio;
  }

  private applyTitleAudioVolume(speaking?: boolean) {
    if (!this.titleAudio) return;
    const isSpeaking =
      speaking ??
      (this.isVoicePlaying || this.voiceInFlightPriority || this.isQueuedVoiceActive);
    this.titleAudio.volume = isSpeaking ? TITLE_MUSIC_DUCK_VOLUME : TITLE_MUSIC_VOLUME;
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
          if (this.wantRainAmbiance && !this.rainActive && !this.sfxMuted) {
            this.setRainAmbiance(true);
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  private unlockedOnce = false;

  public unlock() {
    if (this.wantFolkMusic && !this.musicMuted) {
      const titleAudio = this.getOrCreateTitleAudio();
      if (titleAudio && titleAudio.paused) {
        this.startFolkMusic();
      }
    }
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
      if (this.wantRainAmbiance && !this.rainActive && !this.sfxMuted) {
        this.setRainAmbiance(true);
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
    this.applyTitleAudioVolume(speaking);
  }

  public setMuted(sfxMuted: boolean, voiceMuted: boolean, musicMuted = sfxMuted) {
    this.sfxMuted = sfxMuted;
    this.voiceMuted = voiceMuted;
    this.musicMuted = musicMuted;
    if (sfxMuted) {
      this.setCookingSizzle(false);
      const keepWantRain = this.wantRainAmbiance;
      this.stopRainNodesOnly();
      this.wantRainAmbiance = keepWantRain;
    } else if (this.wantRainAmbiance && !this.rainActive) {
      this.setRainAmbiance(true);
    }
    if (musicMuted) {
      this.stopFolkMusic();
    } else if (this.wantFolkMusic && !this.musicPlaying) {
      this.startFolkMusic();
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

  private stopRainNodesOnly() {
    this.rainActive = false;
    if (this.rainStopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.rainStopTimer);
      this.rainStopTimer = null;
    }
    if (this.rainGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.rainGain.gain.cancelScheduledValues(now);
      this.rainGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }
    if (this.rainSource) {
      const src = this.rainSource;
      this.rainSource = null;
      this.rainGain = null;
      this.rainStopTimer = window.setTimeout(() => {
        this.rainStopTimer = null;
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }, 360);
    } else {
      this.rainGain = null;
    }
  }

  public setRainAmbiance(active: boolean) {
    if (typeof window === 'undefined') return;
    this.wantRainAmbiance = active;
    const shouldRun = active && !this.sfxMuted;
    if (!shouldRun) {
      if (this.rainActive || this.rainSource) {
        this.stopRainNodesOnly();
      }
      return;
    }
    if (this.rainActive) return;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.rainActive = true;

    // 4-second seamless light rain shower + gentle raindrop patter buffer
    const duration = 4.0;
    const sr = ctx.sampleRate;
    const bufferSize = Math.floor(sr * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sr);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      const pink = (b0 + b1 + b2 + white * 0.16) * 0.42;
      // Subtle natural shimmer modulation so rainfall breathes organically
      const breeze = 0.88 + 0.12 * Math.sin((i / bufferSize) * Math.PI * 2 * 2);
      data[i] = pink * breeze;
    }

    // Add delicate individual droplet patters ("tip-tip-tip" on shop awning & wet stone)
    const dropCount = 56;
    for (let d = 0; d < dropCount; d++) {
      const startSample = Math.floor(Math.random() * bufferSize);
      const dropSamples = Math.floor(sr * (0.014 + Math.random() * 0.018));
      const baseFreq = 1100 + Math.random() * 1700;
      const amp = 0.14 + Math.random() * 0.16;
      for (let j = 0; j < dropSamples; j++) {
        const idx = (startSample + j) % bufferSize;
        const env = Math.exp(-j / (dropSamples * 0.28));
        const t = j / sr;
        const ping = Math.sin(2 * Math.PI * (baseFreq + j * 0.18) * t) * 0.55 + (Math.random() * 2 - 1) * 0.45;
        data[idx] = Math.max(-0.95, Math.min(0.95, data[idx] + ping * env * amp));
      }
    }

    // Crossfade first/last 40ms for a seamless click-free loop
    const fadeSamples = Math.min(Math.floor(sr * 0.04), Math.floor(bufferSize / 8));
    for (let i = 0; i < fadeSamples; i++) {
      const alpha = i / fadeSamples;
      const tailIdx = bufferSize - fadeSamples + i;
      const mixed = data[i] * alpha + data[tailIdx] * (1 - alpha);
      data[i] = mixed;
      data[tailIdx] = mixed;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(360, ctx.currentTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3600, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.095, ctx.currentTime + 0.8);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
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

  public startFolkMusic() {
    this.wantFolkMusic = true;
    if (this.musicMuted || typeof window === 'undefined') return;
    const audio = this.getOrCreateTitleAudio();
    if (!audio) return;
    audio.loop = true;
    this.applyTitleAudioVolume();
    if (!audio.paused) {
      this.musicPlaying = true;
      return;
    }
    this.musicPlaying = true;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      void playPromise
        .then(() => {
          if (!this.wantFolkMusic || this.musicMuted) {
            audio.pause();
            audio.currentTime = 0;
            this.musicPlaying = false;
          } else {
            this.musicPlaying = true;
          }
        })
        .catch(() => {
          this.musicPlaying = false;
        });
    }
  }

  public stopFolkMusic() {
    this.wantFolkMusic = false;
    this.musicPlaying = false;
    if (this.titleAudio) {
      try {
        this.titleAudio.pause();
        this.titleAudio.currentTime = 0;
      } catch {
        // ignore
      }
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

  public playCatMeow(fromUserAction = false) {
    if (this.sfxMuted) return;
    const ctx = fromUserAction ? this.ensureContext() : this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const dur = 0.38;
    const pitchJitter = 1 + (Math.random() - 0.5) * 0.1;
    const level = fromUserAction ? 0.18 : 0.11;

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    osc.type = 'sawtooth';
    harm.type = 'triangle';

    // Classic gentle feline "m-e-o-w" contour glide
    osc.frequency.setValueAtTime(480 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(790 * pitchJitter, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(520 * pitchJitter, now + dur);

    harm.frequency.setValueAtTime(960 * pitchJitter, now);
    harm.frequency.exponentialRampToValueAtTime(1580 * pitchJitter, now + 0.11);
    harm.frequency.exponentialRampToValueAtTime(1040 * pitchJitter, now + dur);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(1050, now);
    f1.frequency.exponentialRampToValueAtTime(1720, now + 0.13);
    f1.frequency.exponentialRampToValueAtTime(920, now + dur);
    f1.Q.setValueAtTime(3.2, now);

    const mix = ctx.createGain();
    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.35, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(level, now + 0.045);
    env.gain.setValueAtTime(level * 0.9, now + 0.16);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(mix);
    harm.connect(harmGain);
    harmGain.connect(mix);
    mix.connect(f1);
    f1.connect(env);
    env.connect(ctx.destination);

    osc.start(now);
    harm.start(now);
    osc.stop(now + dur + 0.02);
    harm.stop(now + dur + 0.02);
  }

  public playPunchHit(isHeavy = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Punchy body thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(isHeavy ? 155 : 130, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + (isHeavy ? 0.14 : 0.1));
    thudGain.gain.setValueAtTime(isHeavy ? 0.24 : 0.16, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + (isHeavy ? 0.16 : 0.12));
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.18);

    // Crisp slap transient burst
    const len = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isHeavy ? 1400 : 1850, now);
    bp.Q.setValueAtTime(1.1, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(isHeavy ? 0.18 : 0.12, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
  }

  public playHijackStart() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Door / mount clunk + quick engine rev
    this.triggerMadalBeat(now, 130, 0.14);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(72, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(148, now + 0.26);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.42);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now + 0.06);
    g.gain.setValueAtTime(0.001, now + 0.06);
    g.gain.linearRampToValueAtTime(0.09, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    osc.start(now + 0.06);
    osc.stop(now + 0.46);
  }

  public playVehicleHorn(kind: 'scooter' | 'motorbike' | 'safa_tempo' | 'sajha_bus') {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    if (kind === 'sajha_bus') {
      // Deep dual-tone city bus air horn
      [233.08, 293.66].forEach((freq) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1100, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.085, now + 0.025);
        g.gain.setValueAtTime(0.08, now + 0.28);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
        osc.connect(lp);
        lp.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.4);
      });
    } else if (kind === 'safa_tempo') {
      // Cheery Nepali tempo "peep-peep"
      [0, 0.15].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(520, now + offset);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1500, now + offset);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.05, now + offset + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.11);
        osc.connect(lp);
        lp.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
    } else {
      // Crisp scooter/motorbike "beep-beep!"
      const freq = kind === 'scooter' ? 640 : 490;
      [0, 0.12].forEach((offset) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + offset);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1850, now + offset);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.055, now + offset + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
        osc.connect(lp);
        lp.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.1);
      });
    }
  }
}

export const nepaliAudio = new NepaliAudioEngine();
