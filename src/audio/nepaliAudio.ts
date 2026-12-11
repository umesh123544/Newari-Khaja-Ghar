const TITLE_MUSIC_URL = '/assets/aistudio/newari-song_WnIioGpA_e68461af.mp3';
const TITLE_MUSIC_VOLUME = 0.56;
const TITLE_MUSIC_DUCK_VOLUME = 0.1;

function sanitizeTtsText(raw: string): string {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[•|]+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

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
  if (s.includes('police')) {
    return {
      voiceName: 'Fenrir',
      style:
        'Firm, commanding Nepal Police officer shouting urgent street pursuit warnings in sharp Kathmandu Nepali.',
    };
  }
  if (s.includes('driver')) {
    return {
      voiceName: 'Charon',
      style:
        'Expressive, loud Kathmandu taxi/bus driver reacting quickly in colloquial Nepali.',
    };
  }
  if (s.includes('street')) {
    return {
      voiceName: 'Puck',
      style:
        'Energetic Kathmandu local speaking fast colloquial street Nepali clearly.',
    };
  }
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

  // Dynamic continuous vehicle engine sound
  private engineKind: 'scooter' | 'motorbike' | 'safa_tempo' | 'sajha_bus' | 'car' | 'police_car' | 'plane' | 'helicopter' | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineTurbineGain: GainNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private engineLfoGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineNoiseSource: AudioBufferSourceNode | null = null;
  private engineNoiseFilter: BiquadFilterNode | null = null;
  private engineNoiseGain: GainNode | null = null;
  private engineMasterGain: GainNode | null = null;
  private lastAirBrakeAt = 0;
  private lastSirenAt = 0;
  private lastCrashSfxAt = 0;
  private lastIgniteSfxAt = 0;
  private lastEngineAudioUpdateAt = 0;
  private lastChopperAudioUpdateAt = 0;

  // Concurrent overhead Police Helicopter pursuit rotor wash loop
  private policeChopperActive = false;
  private policeChopperOsc: OscillatorNode | null = null;
  private policeChopperNoise: AudioBufferSourceNode | null = null;
  private policeChopperFilter: BiquadFilterNode | null = null;
  private policeChopperGain: GainNode | null = null;

  // Dedicated SFX soft-limiter & separate clean AI broadcast voice limiter
  private masterCompressor: DynamicsCompressorNode | null = null;
  private voiceCompressor: DynamicsCompressorNode | null = null;

  // Outdoor Himalayan valley & sky birds soundscape
  private wantSkyBirds = false;
  private skyBirdTimer: number | null = null;
  private skyBirdAltitude = 0;

  // Spatial river stream ambience & swimming SFX
  private riverActive = false;
  private riverSource: AudioBufferSourceNode | null = null;
  private riverBodyFilter: BiquadFilterNode | null = null;
  private riverSparkleFilter: BiquadFilterNode | null = null;
  private riverGain: GainNode | null = null;
  private lastRiverAudioUpdateAt = 0;
  private lastAutoDogBarkAt = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const handleGestureUnlock = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', handleGestureUnlock, { passive: true, capture: true });
      window.addEventListener('touchstart', handleGestureUnlock, { passive: true, capture: true });
      window.addEventListener('keydown', handleGestureUnlock, { passive: true, capture: true });
      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.getVoices();
          window.speechSynthesis.addEventListener?.('voiceschanged', () => {
            window.speechSynthesis.getVoices();
          });
        } catch {
          // ignore
        }
      }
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
            this.stopVehicleEngineImmediate();
            this.stopPoliceChopperAudioImmediate();
            this.stopRiverAmbienceImmediate();
            this.stopSkyBirdsTimerOnly();
          } else {
            if (this.wantFolkMusic && !this.musicMuted) {
              this.startFolkMusic();
            }
            if (this.wantRainAmbiance && !this.rainActive && !this.sfxMuted) {
              this.setRainAmbiance(true);
            }
            if (this.wantSkyBirds && !this.sfxMuted) {
              this.scheduleNextBirdChirp(650);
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

  private isAnyVoiceActive(): boolean {
    return this.isVoicePlaying || this.voiceInFlightPriority || this.isQueuedVoiceActive;
  }

  private applyTitleAudioVolume(speaking?: boolean) {
    if (!this.titleAudio) return;
    const isSpeaking = speaking ?? this.isAnyVoiceActive();
    this.titleAudio.volume = isSpeaking ? TITLE_MUSIC_DUCK_VOLUME : TITLE_MUSIC_VOLUME;
  }

  private getMasterOut(ctx: AudioContext): AudioNode {
    if (!this.masterCompressor || this.masterCompressor.context !== ctx) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-12, ctx.currentTime);
      comp.knee.setValueAtTime(12, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.16, ctx.currentTime);
      comp.connect(ctx.destination);
      this.masterCompressor = comp;
    }
    return this.masterCompressor;
  }

  private getVoiceOut(ctx: AudioContext): AudioNode {
    if (!this.voiceCompressor || this.voiceCompressor.context !== ctx) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-5, ctx.currentTime);
      comp.knee.setValueAtTime(12, ctx.currentTime);
      comp.ratio.setValueAtTime(3.2, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);
      comp.connect(ctx.destination);
      this.voiceCompressor = comp;
    }
    return this.voiceCompressor;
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
      this.stopVehicleEngineImmediate();
      this.stopPoliceChopperAudioImmediate();
      this.stopRiverAmbienceImmediate();
      this.stopSkyBirdsTimerOnly();
      const keepWantRain = this.wantRainAmbiance;
      this.stopRainNodesOnly();
      this.wantRainAmbiance = keepWantRain;
    } else {
      if (this.wantRainAmbiance && !this.rainActive) {
        this.setRainAmbiance(true);
      }
      if (this.wantSkyBirds && this.skyBirdTimer === null) {
        this.scheduleNextBirdChirp(700);
      }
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
    _roman: string,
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
      const pickedVoice = nepaliVoice ?? hindiVoice ?? null;
      // Never speak Roman Nepali through a jarring robotic English voice if no Nepali/Hindi voice exists.
      if (!pickedVoice) {
        onEnded?.();
        return;
      }
      const utter = new SpeechSynthesisUtterance(nepali);
      utter.voice = pickedVoice;
      utter.lang = pickedVoice.lang;
      const s = speaker.toLowerCase();
      utter.pitch = s.includes('srijana') || s.includes('maya') ? 1.12 : s.includes('baje') ? 0.9 : 1.0;
      utter.rate = 0.96;
      utter.volume = 0.95;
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
      for (let attempt = 0; attempt < 2; attempt++) {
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
          if (res.ok && data.audioBase64) {
            this.notifyVoiceError(null);
            if (this.ttsCache.size >= 180) {
              const oldest = this.ttsCache.keys().next().value;
              if (oldest) {
                this.ttsCache.delete(oldest);
                this.decodedBufferCache.delete(oldest);
              }
            }
            this.ttsCache.set(cacheKey, data.audioBase64);
            return data.audioBase64;
          }
          if (attempt === 0 && (res.status === 429 || res.status === 503)) {
            await new Promise((r) => setTimeout(r, 1100));
            continue;
          }
          this.notifyVoiceError(
            data.error ?? `AI Voice unavailable (${res.status}).`
          );
          return null;
        } catch {
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 700));
            continue;
          }
          this.notifyVoiceError('Could not connect to AI Voice server.');
          return null;
        }
      }
      return null;
    })().finally(() => {
      this.ttsInFlight.delete(cacheKey);
    });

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
        gainNode.gain.setValueAtTime(1.36, ctx.currentTime);
        const src = ctx.createBufferSource();
        src.buffer = audioBuffer;
        src.connect(gainNode);
        gainNode.connect(this.getVoiceOut(ctx));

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
    audio.volume = 1.0;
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
    const cleanText = sanitizeTtsText(nepali);
    if (this.voiceMuted || typeof window === 'undefined' || !cleanText) return;
    const profile = getSpeakerProfile(speaker);
    void this.fetchGeminiTts(cleanText, profile);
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

    void nextItem.audioPromise.then((base64Audio) => {
      if (this.voiceMuted || seq !== this.speechSeq) {
        this.isQueuedVoiceActive = false;
        this.drainSpeechQueue();
        return;
      }
      this.emitSubtitle(nextItem.speaker, nextItem.nepali, nextItem.roman);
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
    const cleanNepali = sanitizeTtsText(nepali) || nepali.trim();
    if (!cleanNepali) return;

    if (this.voiceMuted || typeof window === 'undefined') {
      this.emitSubtitle(speaker, nepali, roman);
      return;
    }

    const now = Date.now();
    const isPriority = Boolean(options?.priority);
    const shouldQueue = Boolean(options?.queue);
    const profile = getSpeakerProfile(speaker);
    const cacheKey = `${profile.voiceName}::${cleanNepali}`;

    // If caller requested queue OR a voice is already active, enqueue up to 3 unique lines instead of silent drop
    if (
      !isPriority &&
      (shouldQueue ||
        this.isVoicePlaying ||
        this.voiceInFlightPriority ||
        this.isQueuedVoiceActive)
    ) {
      const alreadyQueued = this.speechQueue.some(
        (item) => item.speaker === speaker && item.nepali === cleanNepali
      );
      if (!alreadyQueued && (shouldQueue || this.speechQueue.length < 2)) {
        if (this.speechQueue.length >= 3) {
          this.speechQueue.shift();
        }
        this.speechQueue.push({
          speaker,
          nepali: cleanNepali,
          roman,
          profile,
          cacheKey,
          audioPromise: this.fetchGeminiTts(cleanNepali, profile),
        });
      }
      this.drainSpeechQueue();
      return;
    }

    if (!isPriority && now - this.lastSpeechAt < 1100) {
      return;
    }

    if (isPriority) {
      this.speechQueue = [];
      this.stopActiveVoice();
      this.voiceInFlightPriority = true;
    }

    this.lastSpeechAt = now;
    const seq = ++this.speechSeq;

    void this.fetchGeminiTts(cleanNepali, profile).then((base64Audio) => {
      if (isPriority && seq === this.speechSeq) {
        this.voiceInFlightPriority = false;
      }
      if (this.voiceMuted || seq !== this.speechSeq) return;
      this.emitSubtitle(speaker, nepali, roman);
      const onFinish = () => {
        if (seq === this.speechSeq) {
          this.drainSpeechQueue();
        }
      };
      if (!base64Audio) {
        this.speakFallbackBrowserVoice(cleanNepali, roman, speaker, onFinish);
        return;
      }
      void this.playBase64Wav(base64Audio, cacheKey, onFinish);
    });
  }

  public playRadioTune() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);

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
    noiseGain.gain.setValueAtTime(0.11, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(out);
    noise.start(now);

    // Classic 2-tone Radio bulletin chime
    [659.25, 880].forEach((freq, i) => {
      const t = now + 0.14 + i * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public speakRadioNews(nepali: string, roman: string, onDone?: () => void) {
    const cleanNepali = sanitizeTtsText(nepali) || nepali.trim();
    if (this.voiceMuted || typeof window === 'undefined' || !cleanNepali) {
      this.emitSubtitle('Radio Nepal', nepali, roman);
      onDone?.();
      return;
    }
    this.stopActiveVoice();
    this.voiceInFlightPriority = true;
    const seq = ++this.speechSeq;
    this.lastSpeechAt = Date.now();

    const profile = getSpeakerProfile('Radio Nepal');
    const cacheKey = `${profile.voiceName}::${cleanNepali}`;
    void this.fetchGeminiTts(cleanNepali, profile).then((base64Audio) => {
      if (seq === this.speechSeq) {
        this.voiceInFlightPriority = false;
      }
      if (this.voiceMuted || seq !== this.speechSeq) {
        onDone?.();
        return;
      }
      this.emitSubtitle('Radio Nepal', nepali, roman);
      if (!base64Audio) {
        this.speakFallbackBrowserVoice(cleanNepali, roman, 'Radio Nepal', onDone);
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
    gain.gain.linearRampToValueAtTime(0.052, ctx.currentTime + 0.25);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getMasterOut(ctx));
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
    gain.gain.setValueAtTime(volume * 1.45, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
    osc.connect(gain);
    gain.connect(this.getMasterOut(this.ctx));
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
    this.stopRiverAmbienceImmediate();
    this.speechSeq += 1;
    this.stopActiveVoice();
  }

  public playUiClick(variant: 'play' | 'setting' | 'default' = 'default') {
    this.unlock();
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);

    // Tactile crisp click transient
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    const startFreq = variant === 'play' ? 760 : variant === 'setting' ? 620 : 540;
    const endFreq = variant === 'play' ? 1180 : variant === 'setting' ? 420 : 360;
    clickOsc.frequency.setValueAtTime(startFreq, now);
    clickOsc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.055);
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(0.24, now + 0.006);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    clickOsc.connect(clickGain);
    clickGain.connect(out);
    clickOsc.start(now);
    clickOsc.stop(now + 0.095);

    if (variant === 'play') {
      // Warm celebratory confirmation sparkle for Play
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(880, now + 0.03);
      chime.frequency.exponentialRampToValueAtTime(1318.5, now + 0.14);
      chimeGain.gain.setValueAtTime(0.0001, now + 0.03);
      chimeGain.gain.linearRampToValueAtTime(0.18, now + 0.045);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      chime.connect(chimeGain);
      chimeGain.connect(out);
      chime.start(now + 0.03);
      chime.stop(now + 0.24);
    }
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

  public playDogBark(fromUserAction = false, volumeScale = 1.0) {
    if (this.sfxMuted) return;
    if (!fromUserAction) {
      const nowMs = performance.now();
      if (nowMs - this.lastAutoDogBarkAt < 520) return;
      this.lastAutoDogBarkAt = nowMs;
    }
    const ctx = fromUserAction ? this.ensureContext() : this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const bursts = Math.random() > 0.58 ? [0, 0.2, 0.42] : [0, 0.2];
    const driveCurve = this.getGlottalCurve();
    const clampedVol = Math.max(0.18, Math.min(1.25, volumeScale));
    const baseLevel = (fromUserAction ? 0.38 : 0.31) * clampedVol;

    bursts.forEach((offset, idx) => {
      const start = now + offset;
      const dur = idx === 1 ? 0.155 : 0.175;
      const pitchJitter = 1 + (Math.random() - 0.5) * 0.08 + (idx === 1 ? 0.07 : idx === 2 ? -0.04 : 0);

      // 1. Asymmetrical glottal vocal fold excitation + chest sub-harmonic + vocal fold rasp LFO
      const glottisMain = ctx.createOscillator();
      const glottisSub = ctx.createOscillator();
      const raspLfo = ctx.createOscillator();
      const raspGain = ctx.createGain();
      const glottisMix = ctx.createGain();
      const shaper = ctx.createWaveShaper();

      glottisMain.type = 'sawtooth';
      glottisMain.frequency.setValueAtTime(165 * pitchJitter, start);
      glottisMain.frequency.exponentialRampToValueAtTime(360 * pitchJitter, start + 0.022);
      glottisMain.frequency.exponentialRampToValueAtTime(190 * pitchJitter, start + 0.085);
      glottisMain.frequency.exponentialRampToValueAtTime(112 * pitchJitter, start + dur);

      glottisSub.type = 'triangle';
      glottisSub.frequency.setValueAtTime(95 * pitchJitter, start);
      glottisSub.frequency.exponentialRampToValueAtTime(185 * pitchJitter, start + 0.022);
      glottisSub.frequency.exponentialRampToValueAtTime(68 * pitchJitter, start + dur);

      raspLfo.type = 'sine';
      raspLfo.frequency.setValueAtTime(38 + Math.random() * 12, start);
      raspGain.gain.setValueAtTime(28, start);
      raspLfo.connect(raspGain);
      raspGain.connect(glottisMain.frequency);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.7, start);

      shaper.curve = driveCurve;
      shaper.oversample = '2x';

      glottisMain.connect(glottisMix);
      glottisSub.connect(subGain);
      subGain.connect(glottisMix);
      glottisMix.connect(shaper);

      // Warm chest "bow" thump reinforcement so barks sound full on laptop & mobile speakers
      const chestOsc = ctx.createOscillator();
      const chestGain = ctx.createGain();
      chestOsc.type = 'sine';
      chestOsc.frequency.setValueAtTime(220 * pitchJitter, start);
      chestOsc.frequency.exponentialRampToValueAtTime(105 * pitchJitter, start + dur);
      chestGain.gain.setValueAtTime(0.0001, start);
      chestGain.gain.linearRampToValueAtTime(baseLevel * 0.58, start + 0.015);
      chestGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      chestOsc.connect(chestGain);
      chestGain.connect(this.getMasterOut(ctx));
      chestOsc.start(start);
      chestOsc.stop(start + dur + 0.015);

      // 2. Parallel Canine Vocal-Tract Formant Filters (Chest F1, Snapping Jaw/Mouth F2, Nasal Bite F3)
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(450 * pitchJitter, start);
      f1.frequency.exponentialRampToValueAtTime(295, start + dur);
      f1.Q.setValueAtTime(1.85, start);

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(1120 * pitchJitter, start);
      f2.frequency.exponentialRampToValueAtTime(560, start + dur);
      f2.Q.setValueAtTime(2.1, start);

      const f3 = ctx.createBiquadFilter();
      f3.type = 'bandpass';
      f3.frequency.setValueAtTime(2100, start);
      f3.Q.setValueAtTime(1.8, start);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.92, start);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(1.05, start);
      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.32, start);

      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0.0001, start);
      envGain.gain.exponentialRampToValueAtTime(baseLevel, start + 0.016);
      envGain.gain.setValueAtTime(baseLevel * 0.88, start + 0.05);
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
      envGain.connect(this.getMasterOut(ctx));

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
      breathGain.connect(this.getMasterOut(ctx));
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
    env.connect(this.getMasterOut(ctx));

    osc.start(now);
    harm.start(now);
    osc.stop(now + dur + 0.02);
    harm.stop(now + dur + 0.02);
  }

  public playPunchHit(isHeavy = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);

    // Punchy body thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(isHeavy ? 155 : 130, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + (isHeavy ? 0.14 : 0.1));
    thudGain.gain.setValueAtTime(isHeavy ? 0.38 : 0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + (isHeavy ? 0.16 : 0.12));
    thud.connect(thudGain);
    thudGain.connect(out);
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
    ng.gain.setValueAtTime(isHeavy ? 0.28 : 0.2, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    noise.start(now);
  }

  public playPoliceSiren() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSirenAt < 4200) return;
    this.lastSirenAt = nowMs;

    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);
    const dur = 2.4;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const master = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    g2.gain.setValueAtTime(0.35, now);

    // 4-cycle classic Nepal Police patrol hi-lo/wail siren
    [0, 0.58, 1.16, 1.74].forEach((offset, idx) => {
      const freq = idx % 2 === 0 ? 790 : 590;
      osc1.frequency.setValueAtTime(freq, now + offset);
      osc2.frequency.setValueAtTime(freq * 2, now + offset);
    });

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.Q.setValueAtTime(1.1, now);

    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.15, now + 0.06);
    master.gain.setValueAtTime(0.145, now + dur - 0.16);
    master.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc1.connect(bp);
    osc2.connect(g2);
    g2.connect(bp);
    bp.connect(master);
    master.connect(out);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.03);
    osc2.stop(now + dur + 0.03);
  }

  private stopSkyBirdsTimerOnly() {
    if (this.skyBirdTimer !== null) {
      window.clearTimeout(this.skyBirdTimer);
      this.skyBirdTimer = null;
    }
  }

  public setOutdoorSkyBirds(active: boolean, altitudeM = 0) {
    this.wantSkyBirds = active;
    this.skyBirdAltitude = Math.max(0, altitudeM);
    if (!active || this.sfxMuted) {
      this.stopSkyBirdsTimerOnly();
      return;
    }
    if (this.skyBirdTimer === null) {
      this.scheduleNextBirdChirp(850);
    }
  }

  private scheduleNextBirdChirp(initialDelayMs?: number) {
    this.stopSkyBirdsTimerOnly();
    if (!this.wantSkyBirds || this.sfxMuted || typeof window === 'undefined') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const delay = initialDelayMs ?? (1700 + Math.random() * 2400);
    this.skyBirdTimer = window.setTimeout(() => {
      this.skyBirdTimer = null;
      if (!this.wantSkyBirds || this.sfxMuted) return;
      this.triggerSkyBirdCall();
      this.scheduleNextBirdChirp();
    }, delay);
  }

  private triggerSkyBirdCall() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.sfxMuted) return;
    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);
    const highSky = this.skyBirdAltitude > 2.5 || Math.random() < 0.28;

    if (highSky) {
      // Soaring Himalayan kite / eagle clear harmonic glide cry
      const dur = 0.42 + Math.random() * 0.22;
      const baseFreq = 2250 + Math.random() * 480;
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const harmG = ctx.createGain();
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 0.88, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.12, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + dur);

      harm.type = 'triangle';
      harm.frequency.setValueAtTime(baseFreq * 1.76, now);
      harm.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, now + dur);
      harmG.gain.setValueAtTime(0.18, now);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(14 + Math.random() * 6, now);
      vibG.gain.setValueAtTime(34, now);
      vib.connect(vibG);
      vibG.connect(osc.frequency);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100, now);
      bp.Q.setValueAtTime(1.1, now);

      const peak = this.skyBirdAltitude > 2 ? 0.095 : 0.072;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.055);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(bp);
      harm.connect(harmG);
      harmG.connect(bp);
      bp.connect(g);
      g.connect(out);

      osc.start(now);
      harm.start(now);
      vib.start(now);
      osc.stop(now + dur + 0.03);
      harm.stop(now + dur + 0.03);
      vib.stop(now + dur + 0.03);
      return;
    }

    // Crisp multi-note valley songbird chirps & syrinx trills ("chwee-chwee-chirr!")
    const notes = 2 + Math.floor(Math.random() * 2);
    let cursor = now;
    for (let n = 0; n < notes; n++) {
      const start = cursor;
      const dur = 0.075 + Math.random() * 0.055;
      const fStart = 2500 + Math.random() * 950;
      const fPeak = fStart + 650 + Math.random() * 700;
      const fEnd = fStart - 250 + Math.random() * 450;

      const osc = ctx.createOscillator();
      const fm = ctx.createOscillator();
      const fmGain = ctx.createGain();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(fStart, start);
      osc.frequency.exponentialRampToValueAtTime(fPeak, start + dur * 0.45);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1400, fEnd), start + dur);

      fm.type = 'sine';
      fm.frequency.setValueAtTime(26 + Math.random() * 14, start);
      fmGain.gain.setValueAtTime(110, start);
      fm.connect(fmGain);
      fmGain.connect(osc.frequency);

      const peak = 0.058 + Math.random() * 0.028;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(g);
      g.connect(out);

      osc.start(start);
      fm.start(start);
      osc.stop(start + dur + 0.02);
      fm.stop(start + dur + 0.02);

      cursor += dur + 0.045 + Math.random() * 0.055;
    }
  }

  private stopVehicleEngineImmediate() {
    const nodes = [this.engineOsc1, this.engineOsc2, this.engineLfo, this.engineNoiseSource];
    for (const src of nodes) {
      if (!src) continue;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    for (const g of [
      this.engineTurbineGain,
      this.engineLfoGain,
      this.engineFilter,
      this.engineNoiseFilter,
      this.engineNoiseGain,
      this.engineMasterGain,
    ]) {
      if (!g) continue;
      try {
        g.disconnect();
      } catch {
        // ignore
      }
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineTurbineGain = null;
    this.engineLfo = null;
    this.engineLfoGain = null;
    this.engineFilter = null;
    this.engineNoiseSource = null;
    this.engineNoiseFilter = null;
    this.engineNoiseGain = null;
    this.engineMasterGain = null;
    this.engineKind = null;
  }

  private stopPoliceChopperAudioImmediate() {
    this.policeChopperActive = false;
    for (const src of [this.policeChopperOsc, this.policeChopperNoise]) {
      if (!src) continue;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    for (const node of [this.policeChopperFilter, this.policeChopperGain]) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.policeChopperOsc = null;
    this.policeChopperNoise = null;
    this.policeChopperFilter = null;
    this.policeChopperGain = null;
  }

  public setPoliceChopperAudio(active: boolean, distanceRatio = 0.7) {
    if (!active || this.sfxMuted) {
      if (this.policeChopperActive) {
        this.stopPoliceChopperAudioImmediate();
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const prox = Math.max(0.18, Math.min(1, distanceRatio));

    if (!this.policeChopperActive) {
      this.stopPoliceChopperAudioImmediate();
      this.policeChopperActive = true;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(28, now);

      const nLen = Math.floor(ctx.sampleRate * 1.6);
      const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const nd = nBuf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < nLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.94 * b0 + w * 0.06;
        const chop = 0.45 + 0.55 * Math.sin((i / ctx.sampleRate) * Math.PI * 2 * 13.8);
        nd[i] = b0 * 1.5 * chop;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = nBuf;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      filter.Q.setValueAtTime(1.1, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      const oscG = ctx.createGain();
      oscG.gain.setValueAtTime(0.28, now);

      osc.connect(oscG);
      oscG.connect(filter);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.getMasterOut(ctx));

      osc.start(now);
      noise.start(now);

      this.policeChopperOsc = osc;
      this.policeChopperNoise = noise;
      this.policeChopperFilter = filter;
      this.policeChopperGain = gain;
      this.lastChopperAudioUpdateAt = 0;
    }

    const nowMs = performance.now();
    if (
      this.policeChopperFilter &&
      this.policeChopperGain &&
      this.policeChopperOsc &&
      nowMs - this.lastChopperAudioUpdateAt >= 55
    ) {
      this.lastChopperAudioUpdateAt = nowMs;
      const duck = this.isAnyVoiceActive() ? 0.34 : 1.0;
      this.policeChopperOsc.frequency.cancelScheduledValues(now);
      this.policeChopperOsc.frequency.setTargetAtTime(27 + prox * 5, now, 0.1);
      this.policeChopperFilter.frequency.cancelScheduledValues(now);
      this.policeChopperFilter.frequency.setTargetAtTime(220 + prox * 280, now, 0.1);
      this.policeChopperGain.gain.cancelScheduledValues(now);
      this.policeChopperGain.gain.setTargetAtTime((0.032 + prox * 0.085) * duck, now, 0.12);
    }
  }

  private playAirBrakeHiss(ctx: AudioContext, heavyBus: boolean) {
    const nowMs = performance.now();
    if (nowMs - this.lastAirBrakeAt < 1100) return;
    this.lastAirBrakeAt = nowMs;

    const now = ctx.currentTime;
    const dur = heavyBus ? 0.28 : 0.14;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * (heavyBus ? 0.48 : 0.35)));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(heavyBus ? 2600 : 1900, now);
    hp.Q.setValueAtTime(heavyBus ? 0.9 : 1.4, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(heavyBus ? 0.085 : 0.032, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.getMasterOut(ctx));
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public updateVehicleEngine(
    kind: 'scooter' | 'motorbike' | 'safa_tempo' | 'sajha_bus' | 'car' | 'police_car' | 'plane' | 'helicopter' | null,
    speedRatio: number,
    isBraking = false,
    active = true,
    altitudeM = 0
  ) {
    if (!active || !kind || this.sfxMuted) {
      if (this.engineKind !== null) {
        this.stopVehicleEngineImmediate();
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const nowMs = performance.now();
    const r = Math.max(0, Math.min(1, speedRatio));
    let justCreated = false;

    if (this.engineKind !== kind) {
      justCreated = true;
      this.stopVehicleEngineImmediate();
      this.engineKind = kind;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc2Gain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const master = ctx.createGain();

      filter.type = 'lowpass';

      if (kind === 'sajha_bus') {
        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc2Gain.gain.setValueAtTime(0.55, now);
        filter.Q.setValueAtTime(1.8, now);
        lfo.type = 'sine';
        lfoGain.gain.setValueAtTime(0.028, now);
      } else if (kind === 'safa_tempo') {
        osc1.type = 'triangle';
        osc2.type = 'sine';
        osc2Gain.gain.setValueAtTime(0.45, now);
        filter.Q.setValueAtTime(1.1, now);
        lfo.type = 'sine';
        lfoGain.gain.setValueAtTime(0.008, now);
      } else if (kind === 'motorbike') {
        osc1.type = 'sawtooth';
        osc2.type = 'square';
        osc2Gain.gain.setValueAtTime(0.38, now);
        filter.Q.setValueAtTime(2.3, now);
        lfo.type = 'sine';
        lfoGain.gain.setValueAtTime(0.022, now);
      } else if (kind === 'car' || kind === 'police_car') {
        osc1.type = 'triangle';
        osc2.type = 'sawtooth';
        osc2Gain.gain.setValueAtTime(kind === 'police_car' ? 0.36 : 0.32, now);
        filter.Q.setValueAtTime(kind === 'police_car' ? 1.45 : 1.2, now);
        lfo.type = 'sine';
        lfoGain.gain.setValueAtTime(0.014, now);
      } else if (kind === 'helicopter') {
        // Authentic rescue helicopter: deep turboshaft thump + blade-slap chopper pulse + rotor wash
        osc1.type = 'sawtooth';
        osc2.type = 'sine';
        osc2Gain.gain.setValueAtTime(0.14, now);
        filter.Q.setValueAtTime(1.4, now);
        lfo.type = 'triangle';
        lfoGain.gain.setValueAtTime(0.055, now);

        const nLen = Math.floor(ctx.sampleRate * 2.0);
        const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
        const nd = nBuf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < nLen; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.96 * b0 + white * 0.04;
          b1 = 0.78 * b1 + white * 0.22;
          // Rhythmic 14.5 Hz main blade pass pulse baked subtly into wash noise
          const chop = 0.52 + 0.48 * Math.sin((i / ctx.sampleRate) * Math.PI * 2 * 14.5);
          nd[i] = (b0 * 1.4 + b1 * 0.4) * chop;
        }
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = nBuf;
        nSrc.loop = true;

        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(340, now);
        nFilter.Q.setValueAtTime(0.65, now);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);

        nSrc.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(master);
        nSrc.start(now);

        this.engineNoiseSource = nSrc;
        this.engineNoiseFilter = nFilter;
        this.engineNoiseGain = nGain;
      } else if (kind === 'plane') {
        // Real twin-turboprop propeller shaft rumble + compressor spool + aerodynamic prop-wash noise
        osc1.type = 'sawtooth';
        osc2.type = 'sine';
        osc2Gain.gain.setValueAtTime(0.08, now);
        filter.Q.setValueAtTime(0.85, now);
        lfo.type = 'sine';
        lfoGain.gain.setValueAtTime(0.03, now);

        const nLen = Math.floor(ctx.sampleRate * 2.4);
        const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
        const nd = nBuf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < nLen; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.96 * b0 + white * 0.04;
          b1 = 0.72 * b1 + white * 0.28;
          nd[i] = (b0 * 1.45 + b1 * 0.45) * 0.85;
        }
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = nBuf;
        nSrc.loop = true;

        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(480, now);
        nFilter.Q.setValueAtTime(0.55, now);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);

        nSrc.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(master);
        nSrc.start(now);

        this.engineNoiseSource = nSrc;
        this.engineNoiseFilter = nFilter;
        this.engineNoiseGain = nGain;
      } else {
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc2Gain.gain.setValueAtTime(0.5, now);
        filter.Q.setValueAtTime(1.5, now);
        lfo.type = 'sine';
        lfoGain.gain.setValueAtTime(0.016, now);
      }

      master.gain.setValueAtTime(0.0001, now);
      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(master);
      lfo.connect(lfoGain);
      lfoGain.connect(master.gain);
      master.connect(this.getMasterOut(ctx));

      osc1.start(now);
      osc2.start(now);
      lfo.start(now);

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineTurbineGain = osc2Gain;
      this.engineLfo = lfo;
      this.engineLfoGain = lfoGain;
      this.engineFilter = filter;
      this.engineMasterGain = master;
    }

    if (
      !this.engineOsc1 ||
      !this.engineOsc2 ||
      !this.engineLfo ||
      !this.engineFilter ||
      !this.engineMasterGain
    ) {
      return;
    }

    if (!justCreated && nowMs - this.lastEngineAudioUpdateAt < 45) {
      if (isBraking && r > (kind === 'sajha_bus' ? 0.3 : 0.55) && kind !== 'plane' && kind !== 'helicopter') {
        this.playAirBrakeHiss(ctx, kind === 'sajha_bus');
      }
      return;
    }
    this.lastEngineAudioUpdateAt = nowMs;

    const voiceDuck = this.isAnyVoiceActive() ? 0.34 : 1.0;

    let f1 = 68;
    let f2 = 136;
    let lfoFreq = 14;
    let cutoff = 350;
    let targetGain = 0.06;

    if (kind === 'sajha_bus') {
      f1 = 31 + r * 46;
      f2 = 62 + r * 92 + 1.4;
      lfoFreq = 8.5 + r * 15;
      cutoff = 175 + r * 390;
      targetGain = 0.078 + r * 0.065;
    } else if (kind === 'safa_tempo') {
      f1 = 88 + r * 210;
      f2 = 240 + r * 520;
      lfoFreq = 13 + r * 18;
      cutoff = 520 + r * 1350;
      targetGain = 0.025 + r * 0.065;
    } else if (kind === 'motorbike') {
      f1 = 44 + r * 94;
      f2 = 22 + r * 47;
      lfoFreq = 11 + r * 26;
      cutoff = 230 + r * 820;
      targetGain = 0.068 + r * 0.068;
    } else if (kind === 'car' || kind === 'police_car') {
      const policeBoost = kind === 'police_car' ? 1.1 : 1.0;
      f1 = (48 + r * 92) * policeBoost;
      f2 = (96 + r * 184) * policeBoost;
      lfoFreq = 16 + r * 26;
      cutoff = 260 + r * 800;
      targetGain = 0.052 + r * 0.066;
    } else if (kind === 'helicopter') {
      const airLoad = altitudeM > 0.25 ? Math.min(1, altitudeM / 12) * 0.22 : 0;
      f1 = 27 + r * 14 + airLoad * 8;
      f2 = 340 + r * 165 + airLoad * 75;
      lfoFreq = 13.5 + r * 4.5 + airLoad * 2.5;
      cutoff = 160 + r * 140 + airLoad * 90;
      targetGain = 0.088 + r * 0.048 + airLoad * 0.024;

      if (this.engineTurbineGain) {
        this.engineTurbineGain.gain.cancelScheduledValues(now);
        this.engineTurbineGain.gain.setTargetAtTime(0.08 + r * 0.09, now, 0.08);
      }
      if (this.engineNoiseFilter && this.engineNoiseGain) {
        this.engineNoiseFilter.frequency.cancelScheduledValues(now);
        this.engineNoiseFilter.frequency.setTargetAtTime(320 + r * 480 + airLoad * 240, now, 0.08);
        this.engineNoiseGain.gain.cancelScheduledValues(now);
        this.engineNoiseGain.gain.setTargetAtTime(0.68 + r * 0.55 + airLoad * 0.35, now, 0.08);
      }
    } else if (kind === 'plane') {
      const airBoost = altitudeM > 0.5 ? Math.min(1, altitudeM / 18) * 0.18 : 0;
      f1 = 38 + r * 46;
      f2 = 290 + r * 380;
      lfoFreq = 12 + r * 18;
      cutoff = 190 + r * 240;
      targetGain = 0.082 + r * 0.075 + airBoost * 0.03;

      if (this.engineTurbineGain) {
        this.engineTurbineGain.gain.cancelScheduledValues(now);
        this.engineTurbineGain.gain.setTargetAtTime(0.06 + r * 0.09, now, 0.08);
      }
      if (this.engineNoiseFilter && this.engineNoiseGain) {
        this.engineNoiseFilter.frequency.cancelScheduledValues(now);
        this.engineNoiseFilter.frequency.setTargetAtTime(420 + r * 1450 + airBoost * 550, now, 0.08);
        this.engineNoiseGain.gain.cancelScheduledValues(now);
        this.engineNoiseGain.gain.setTargetAtTime(0.45 + r * 0.72 + airBoost * 0.3, now, 0.08);
      }
    } else {
      f1 = 68 + r * 108;
      f2 = 136 + r * 216;
      lfoFreq = 15 + r * 25;
      cutoff = 300 + r * 660;
      targetGain = 0.056 + r * 0.058;
    }

    this.engineOsc1.frequency.cancelScheduledValues(now);
    this.engineOsc1.frequency.setTargetAtTime(f1, now, 0.06);
    this.engineOsc2.frequency.cancelScheduledValues(now);
    this.engineOsc2.frequency.setTargetAtTime(f2, now, 0.06);
    this.engineLfo.frequency.cancelScheduledValues(now);
    this.engineLfo.frequency.setTargetAtTime(lfoFreq, now, 0.06);
    this.engineFilter.frequency.cancelScheduledValues(now);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
    this.engineMasterGain.gain.cancelScheduledValues(now);
    this.engineMasterGain.gain.setTargetAtTime(targetGain * voiceDuck, now, 0.07);

    if (isBraking && r > (kind === 'sajha_bus' ? 0.3 : 0.55) && kind !== 'plane' && kind !== 'helicopter') {
      this.playAirBrakeHiss(ctx, kind === 'sajha_bus');
    }
  }

  public playHijackStart() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    // Door / starter clunk + quick engine crank flare
    this.triggerMadalBeat(now, 125, 0.16);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(142, now + 0.24);
    osc.frequency.exponentialRampToValueAtTime(84, now + 0.42);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, now + 0.05);
    g.gain.setValueAtTime(0.001, now + 0.05);
    g.gain.linearRampToValueAtTime(0.14, now + 0.11);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.getMasterOut(ctx));
    osc.start(now + 0.05);
    osc.stop(now + 0.46);
  }

  public playVehicleHorn(kind: 'scooter' | 'motorbike' | 'safa_tempo' | 'sajha_bus' | 'car' | 'police_car' | 'plane' | 'helicopter') {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);

    if (kind === 'police_car') {
      // Tactical Police Interceptor dual-burst yelp chirp
      [0, 0.21].forEach((offset, idx) => {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(idx === 0 ? 640 : 840, start);
        osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 980 : 620, start + 0.16);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1150, start);
        bp.Q.setValueAtTime(1.1, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.18, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
        osc.connect(bp);
        bp.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.2);
      });
      return;
    }

    if (kind === 'helicopter') {
      // Rescue Helicopter twin-pulse PA horn / rescue beacon tone
      [0, 0.19].forEach((offset) => {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(740, start);
        osc.frequency.linearRampToValueAtTime(622.25, start + 0.12);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.16, start + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
        osc.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.18);
      });
      return;
    }

    if (kind === 'plane') {
      // Twin-tone cockpit cabin chime + warm ramp horn pulse
      [659.25, 830.61].forEach((freq, idx) => {
        const start = now + idx * 0.11;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.16, start + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
        osc.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.36);
      });
      return;
    }

    if (kind === 'sajha_bus') {
      // Twin-trumpet pneumatic bus air horn (warm brass chord + air flare)
      const flare = ctx.createBiquadFilter();
      flare.type = 'bandpass';
      flare.frequency.setValueAtTime(840, now);
      flare.Q.setValueAtTime(1.4, now);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1950, now);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.2, now + 0.032);
      master.gain.setValueAtTime(0.19, now + 0.34);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

      flare.connect(lp);
      lp.connect(master);
      master.connect(out);

      [
        { freq: 185, type: 'sawtooth' as OscillatorType, gain: 0.55 },
        { freq: 233.08, type: 'sawtooth' as OscillatorType, gain: 0.52 },
        { freq: 370, type: 'triangle' as OscillatorType, gain: 0.25 },
      ].forEach((voice) => {
        const osc = ctx.createOscillator();
        const vg = ctx.createGain();
        osc.type = voice.type;
        osc.frequency.setValueAtTime(voice.freq * 0.94, now);
        osc.frequency.exponentialRampToValueAtTime(voice.freq, now + 0.04);
        osc.frequency.setValueAtTime(voice.freq, now + 0.36);
        osc.frequency.exponentialRampToValueAtTime(voice.freq * 0.96, now + 0.5);
        vg.gain.setValueAtTime(voice.gain, now);
        osc.connect(vg);
        vg.connect(flare);
        osc.start(now);
        osc.stop(now + 0.52);
      });
    } else if (kind === 'safa_tempo') {
      // Classic Nepali Safa Tempo twin-disc electric horn ("peep-peep!")
      [0, 0.165].forEach((offset) => {
        const start = now + offset;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1120, start);
        bp.Q.setValueAtTime(1.3, start);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1750, start);

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, start);
        master.gain.linearRampToValueAtTime(0.15, start + 0.015);
        master.gain.setValueAtTime(0.14, start + 0.085);
        master.gain.exponentialRampToValueAtTime(0.0001, start + 0.125);

        bp.connect(lp);
        lp.connect(master);
        master.connect(out);

        [415, 523.25, 1245].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const vg = ctx.createGain();
          osc.type = idx === 2 ? 'sine' : 'sawtooth';
          osc.frequency.setValueAtTime(f, start);
          vg.gain.setValueAtTime(idx === 2 ? 0.16 : 0.45, start);
          osc.connect(vg);
          vg.connect(bp);
          osc.start(start);
          osc.stop(start + 0.135);
        });
      });
    } else if (kind === 'motorbike') {
      // Windtone motorcycle disc horn (rich metallic punchy honk)
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1250, now);
      bp.Q.setValueAtTime(1.5, now);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1900, now);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.165, now + 0.014);
      master.gain.setValueAtTime(0.155, now + 0.15);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      bp.connect(lp);
      lp.connect(master);
      master.connect(out);

      [440, 554.37, 880].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const vg = ctx.createGain();
        osc.type = idx === 2 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f * 0.97, now);
        osc.frequency.linearRampToValueAtTime(f, now + 0.02);
        vg.gain.setValueAtTime(idx === 2 ? 0.22 : 0.48, now);
        osc.connect(vg);
        vg.connect(bp);
        osc.start(now);
        osc.stop(now + 0.23);
      });
    } else if (kind === 'car') {
      // Rich dual-tone automotive sedan horn (G4 + B4 Fiamm-style chord)
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980, now);
      bp.Q.setValueAtTime(1.15, now);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2100, now);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.18, now + 0.018);
      master.gain.setValueAtTime(0.17, now + 0.21);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.31);

      bp.connect(lp);
      lp.connect(master);
      master.connect(out);

      [
        { freq: 392.0, type: 'sawtooth' as OscillatorType, gain: 0.46 },
        { freq: 493.88, type: 'sawtooth' as OscillatorType, gain: 0.44 },
        { freq: 784.0, type: 'triangle' as OscillatorType, gain: 0.2 },
      ].forEach((voice) => {
        const osc = ctx.createOscillator();
        const vg = ctx.createGain();
        osc.type = voice.type;
        osc.frequency.setValueAtTime(voice.freq * 0.98, now);
        osc.frequency.linearRampToValueAtTime(voice.freq, now + 0.025);
        vg.gain.setValueAtTime(voice.gain, now);
        osc.connect(vg);
        vg.connect(bp);
        osc.start(now);
        osc.stop(now + 0.32);
      });
    } else {
      // Crisp scooter twin-tap horn ("beep-beep!")
      [0, 0.135].forEach((offset) => {
        const start = now + offset;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1350, start);
        bp.Q.setValueAtTime(1.2, start);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2050, start);

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, start);
        master.gain.linearRampToValueAtTime(0.145, start + 0.01);
        master.gain.setValueAtTime(0.135, start + 0.075);
        master.gain.exponentialRampToValueAtTime(0.0001, start + 0.105);

        bp.connect(lp);
        lp.connect(master);
        master.connect(out);

        [512, 645].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const vg = ctx.createGain();
          osc.type = idx === 0 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(f, start);
          vg.gain.setValueAtTime(idx === 0 ? 0.52 : 0.38, start);
          osc.connect(vg);
          vg.connect(bp);
          osc.start(start);
          osc.stop(start + 0.115);
        });
      });
    }
  }

  public playVehicleCrash(intensity = 0.65) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCrashSfxAt < 180) return;
    this.lastCrashSfxAt = nowMs;

    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);
    const power = Math.max(0.2, Math.min(1.25, intensity));

    // Heavy chassis impact thump
    const thump = ctx.createOscillator();
    const thumpG = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(115 + power * 45, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.19);
    thumpG.gain.setValueAtTime(0.0001, now);
    thumpG.gain.linearRampToValueAtTime(0.28 * power, now + 0.012);
    thumpG.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    thump.connect(thumpG);
    thumpG.connect(out);
    thump.start(now);
    thump.stop(now + 0.23);

    // Metallic crunch / scrape noise burst
    const dur = 0.16 + power * 0.12;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920 + power * 480, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.setValueAtTime(1.2, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24 * power, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    noise.start(now);
  }

  public playFireIgnite() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastIgniteSfxAt < 650) return;
    this.lastIgniteSfxAt = nowMs;

    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);
    const dur = 0.55;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.88 * b0 + white * 0.12;
      const crackle = Math.random() < 0.025 ? white * 0.9 : 0;
      const env = Math.sin(Math.min(1, i / (len * 0.18)) * (Math.PI / 2)) * Math.exp(-i / (len * 0.55));
      d[i] = (b0 * 1.6 + crackle) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(640, now);
    bp.frequency.exponentialRampToValueAtTime(1680, now + 0.18);
    bp.frequency.exponentialRampToValueAtTime(520, now + dur);
    bp.Q.setValueAtTime(0.75, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now);
  }

  public playVehicleExplosion(distanceRatio = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);
    const atten = Math.max(0.16, Math.min(1.0, distanceRatio));

    // 1. Sub-bass shockwave boom
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.58);
    subG.gain.setValueAtTime(0.0001, now);
    subG.gain.linearRampToValueAtTime(0.46 * atten, now + 0.018);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    sub.connect(subG);
    subG.connect(out);
    sub.start(now);
    sub.stop(now + 0.68);

    // 2. Heavy rumble blast roar tail (filtered brown-white noise)
    const roarDur = 1.45;
    const rLen = Math.floor(ctx.sampleRate * roarDur);
    const rBuf = ctx.createBuffer(1, rLen, ctx.sampleRate);
    const rd = rBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < rLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.09 * white) / 1.09;
      const env = Math.exp(-i / (rLen * 0.34));
      rd[i] = (last * 2.6 + white * 0.25) * env;
    }
    const rSrc = ctx.createBufferSource();
    rSrc.buffer = rBuf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1350 * (0.45 + 0.55 * atten), now);
    lp.frequency.exponentialRampToValueAtTime(140, now + roarDur);

    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.42 * atten, now + 0.025);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + roarDur);

    rSrc.connect(lp);
    lp.connect(rg);
    rg.connect(out);
    rSrc.start(now);

    // 3. Staggered shrapnel / fiery debris crackles
    [0.09, 0.22, 0.38].forEach((offset, idx) => {
      const start = now + offset;
      const pLen = Math.floor(ctx.sampleRate * 0.09);
      const pBuf = ctx.createBuffer(1, pLen, ctx.sampleRate);
      const pd = pBuf.getChannelData(0);
      for (let i = 0; i < pLen; i++) {
        pd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (pLen * 0.28));
      }
      const pSrc = ctx.createBufferSource();
      pSrc.buffer = pBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 - idx * 240, start);
      bp.Q.setValueAtTime(1.5, start);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.14 * atten, start);
      pg.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
      pSrc.connect(bp);
      bp.connect(pg);
      pg.connect(out);
      pSrc.start(start);
    });
  }

  public playWaterSplash(intensity = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);
    const power = Math.max(0.25, Math.min(1.4, intensity));
    const dur = 0.36 + power * 0.16;

    // Soft low water plop thump
    const plop = ctx.createOscillator();
    const plopG = ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(160 + power * 55, now);
    plop.frequency.exponentialRampToValueAtTime(62, now + 0.14);
    plopG.gain.setValueAtTime(0.0001, now);
    plopG.gain.linearRampToValueAtTime(0.18 * power, now + 0.015);
    plopG.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    plop.connect(plopG);
    plopG.connect(out);
    plop.start(now);
    plop.stop(now + 0.18);

    // Bubbling splash burst
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      smooth = smooth * 0.65 + white * 0.35;
      const env = Math.sin(Math.min(1, i / (len * 0.12)) * (Math.PI / 2)) * Math.exp(-i / (len * 0.42));
      d[i] = smooth * env * 1.8;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.setValueAtTime(0.95, now);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22 * power, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    noise.start(now);
  }

  public playSwimStroke() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;
    const out = this.getMasterOut(ctx);
    const dur = 0.22;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      smooth = smooth * 0.72 + white * 0.28;
      const env = Math.sin((i / len) * Math.PI);
      d[i] = smooth * env * 1.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(640 + Math.random() * 140, now);
    bp.Q.setValueAtTime(1.1, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.115, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(bp);
    bp.connect(g);
    g.connect(out);
    noise.start(now);
  }

  private stopRiverAmbienceImmediate() {
    this.riverActive = false;
    if (this.riverSource) {
      try {
        this.riverSource.stop();
        this.riverSource.disconnect();
      } catch {
        // ignore
      }
      this.riverSource = null;
    }
    if (this.riverBodyFilter) {
      try {
        this.riverBodyFilter.disconnect();
      } catch {
        // ignore
      }
      this.riverBodyFilter = null;
    }
    if (this.riverSparkleFilter) {
      try {
        this.riverSparkleFilter.disconnect();
      } catch {
        // ignore
      }
      this.riverSparkleFilter = null;
    }
    if (this.riverGain) {
      try {
        this.riverGain.disconnect();
      } catch {
        // ignore
      }
      this.riverGain = null;
    }
  }

  public updateRiverAmbience(proximityRatio: number, isSwimming: boolean) {
    if (typeof window === 'undefined') return;
    if (typeof document !== 'undefined' && document.hidden) {
      if (this.riverActive) this.stopRiverAmbienceImmediate();
      return;
    }
    const nowMs = performance.now();
    if (nowMs - this.lastRiverAudioUpdateAt < 85 && this.riverActive === (proximityRatio > 0.02)) {
      return;
    }
    this.lastRiverAudioUpdateAt = nowMs;

    const clamped = Math.max(0, Math.min(1, proximityRatio));
    if (this.sfxMuted || clamped <= 0.015) {
      if (this.riverGain && this.ctx) {
        this.riverGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.14);
      }
      if (clamped <= 0.005 || this.sfxMuted) {
        if (this.riverActive && (!this.ctx || this.sfxMuted)) {
          this.stopRiverAmbienceImmediate();
        }
      }
      return;
    }

    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    if (!this.riverActive || !this.riverGain) {
      const len = Math.floor(ctx.sampleRate * 3.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + white * 0.04;
        b1 = 0.78 * b1 + white * 0.22;
        const ripple = 0.78 + 0.22 * Math.sin((i / ctx.sampleRate) * Math.PI * 3.2);
        data[i] = Math.max(-1, Math.min(1, (b0 * 1.45 + b1 * 0.52) * ripple));
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(520, ctx.currentTime);

      const sparkleFilter = ctx.createBiquadFilter();
      sparkleFilter.type = 'bandpass';
      sparkleFilter.frequency.setValueAtTime(1420, ctx.currentTime);
      sparkleFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      const sparkleGain = ctx.createGain();
      sparkleGain.gain.setValueAtTime(0.42, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      src.connect(bodyFilter);
      src.connect(sparkleFilter);
      sparkleFilter.connect(sparkleGain);
      bodyFilter.connect(master);
      sparkleGain.connect(master);
      master.connect(this.getMasterOut(ctx));
      src.start();

      this.riverSource = src;
      this.riverBodyFilter = bodyFilter;
      this.riverSparkleFilter = sparkleFilter;
      this.riverGain = master;
      this.riverActive = true;
    }

    const now = ctx.currentTime;
    const voiceDuck = this.isAnyVoiceActive() ? 0.55 : 1.0;
    const targetGain = (0.015 + Math.pow(clamped, 1.35) * (isSwimming ? 0.145 : 0.105)) * voiceDuck;
    const bodyCutoff = isSwimming ? 640 : 480 + clamped * 160;
    const sparkleCenter = isSwimming ? 1150 : 1480 + clamped * 260;

    this.riverBodyFilter?.frequency.setTargetAtTime(bodyCutoff, now, 0.14);
    this.riverSparkleFilter?.frequency.setTargetAtTime(sparkleCenter, now, 0.14);
    this.riverGain.gain.setTargetAtTime(targetGain, now, 0.14);
  }
}

export const nepaliAudio = new NepaliAudioEngine();
