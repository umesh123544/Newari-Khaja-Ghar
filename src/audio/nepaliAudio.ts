import { safeParseJsonResponse } from '../utils/safeFetchJson';

export interface NepaliSubtitleEvent {
  id: number;
  speaker: string;
  nepali: string;
  roman: string;
}

export type FootstepSurface = 'indoor' | 'pier' | 'asphalt' | 'grass' | 'water';

type SubtitleListener = (event: NepaliSubtitleEvent) => void;
type VoiceErrorListener = (error: string | null) => void;

function clampFreq(hz: number): number {
  if (!Number.isFinite(hz)) return 220;
  return Math.max(24, Math.min(16000, hz));
}

function clampGain(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1.0, v));
}

/**
 * Soft asymmetric tube/cylinder saturation curve so engines, barks, and horns
 * sound warm and physical instead of harsh raw synthesizer waveforms.
 */
function makeWarmDriveCurve(drive = 2.2): Float32Array<ArrayBuffer> {
  const n = 512;
  const buf = new ArrayBuffer(n * Float32Array.BYTES_PER_ELEMENT);
  const curve = new Float32Array(buf);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh((x + 0.08 * x * x) * drive) / Math.tanh(drive);
  }
  return curve;
}

function normalizeAudioBuffer(buffer: AudioBuffer, targetPeak = 0.88): void {
  const data = buffer.getChannelData(0);
  let maxAbs = 0;
  for (let i = 0; i < data.length; i++) {
    const abs = Math.abs(data[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  if (maxAbs > 1e-5) {
    const scale = targetPeak / maxAbs;
    for (let i = 0; i < data.length; i++) {
      data[i] *= scale;
    }
  }
}

/**
 * Loud, crystal-clear natural acoustic procedural Web Audio SFX, environment engine,
 * and Gemini AI Nepali voice engine for street locals, drivers & Nepal Police.
 */
class GameSoundEngine {
  private ctx: AudioContext | null = null;
  private mixBus: GainNode | null = null;
  private subTrim: BiquadFilterNode | null = null;
  private clarityEq: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private speechCompressor: DynamicsCompressorNode | null = null;
  private speechGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private gritBuffer: AudioBuffer | null = null;
  private warmDriveCurve: Float32Array<ArrayBuffer> | null = null;

  private sfxMuted = false;
  private voiceMuted = false;
  private audioUnlocked = false;
  private footSide = 0;

  private subtitleListeners = new Set<SubtitleListener>();
  private voiceErrorListeners = new Set<VoiceErrorListener>();
  private subtitleSeq = 0;
  private ttsBufferCache = new Map<string, AudioBuffer>();
  private ttsBase64Cache = new Map<string, string>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceEl: HTMLAudioElement | null = null;
  private voicePlaybackGen = 0;
  private isSpeaking = false;
  private lastSpokeAt = 0;
  private lastSpokeKey = '';
  private lastSpokeKeyAt = 0;

  // Continuous engine cylinder + exhaust airflow + tire rumble nodes
  private engOscA: OscillatorNode | null = null;
  private engOscB: OscillatorNode | null = null;
  private engShaper: WaveShaperNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private engBodyFilter: BiquadFilterNode | null = null;
  private engGain: GainNode | null = null;
  private engLfo: OscillatorNode | null = null;
  private engLfoGain: GainNode | null = null;

  // Engine road-tire / air-intake / propeller airflow noise layer
  private engAirSrc: AudioBufferSourceNode | null = null;
  private engAirFilter: BiquadFilterNode | null = null;
  private engAirGain: GainNode | null = null;

  // Continuous brake tire skid / nature breeze / river / rain / chopper loops
  private brakeSrc: AudioBufferSourceNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;
  private brakeGain: GainNode | null = null;

  private breezeSrc: AudioBufferSourceNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private breezeGain: GainNode | null = null;
  private breezeLfo: OscillatorNode | null = null;

  private riverSrc: AudioBufferSourceNode | null = null;
  private riverFilter: BiquadFilterNode | null = null;
  private riverGain: GainNode | null = null;
  private riverLfo: OscillatorNode | null = null;

  private rainSrc: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  private chopperLfo: OscillatorNode | null = null;
  private chopperFilter: BiquadFilterNode | null = null;
  private chopperSrc: AudioBufferSourceNode | null = null;
  private chopperGain: GainNode | null = null;

  // Continuous Police Cruiser PA Horn Siren (Wail / Yelp / Hi-Lo + Rumbler sub-octave)
  private sirenOscA: OscillatorNode | null = null;
  private sirenOscB: OscillatorNode | null = null;
  private sirenOscC: OscillatorNode | null = null;
  private sirenLfo: OscillatorNode | null = null;
  private sirenLfoGainA: GainNode | null = null;
  private sirenLfoGainB: GainNode | null = null;
  private sirenLfoGainC: GainNode | null = null;
  private sirenLp: BiquadFilterNode | null = null;
  private sirenGain: GainNode | null = null;
  private lastSirenMode: 'wail' | 'yelp' | 'hilo' = 'wail';

  private lastEngineKind: string | null = null;
  private lastOarSplashAt = 0;
  private nextBirdChirpAt = 0;
  private lastSirenAt = 0;
  private lastFootstepAt = 0;

  private getAudioContextCtor(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    return w.AudioContext ?? w.webkitAudioContext ?? null;
  }

  private ensureContext(allowCreate: boolean): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      if (!allowCreate || (this.sfxMuted && this.voiceMuted)) return null;
      const Ctor = this.getAudioContextCtor();
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
        this.warmDriveCurve = makeWarmDriveCurve(2.2);

        // Master chain: mixBus -> subTrim (55Hz HP) -> clarityEq (+3.5dB @ 2.2kHz) -> compressor -> masterGain
        this.mixBus = this.ctx.createGain();
        this.mixBus.gain.value = 1.0;

        this.subTrim = this.ctx.createBiquadFilter();
        this.subTrim.type = 'highpass';
        this.subTrim.frequency.value = 55;
        this.subTrim.Q.value = 0.7;

        this.clarityEq = this.ctx.createBiquadFilter();
        this.clarityEq.type = 'peaking';
        this.clarityEq.frequency.value = 2200;
        this.clarityEq.Q.value = 0.85;
        this.clarityEq.gain.value = 3.5;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -12;
        this.compressor.knee.value = 10;
        this.compressor.ratio.value = 3.0;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.sfxMuted ? 0 : 0.96;

        // Independent crisp speech bus so AI character voices remain clear & separately mutable
        this.speechCompressor = this.ctx.createDynamicsCompressor();
        this.speechCompressor.threshold.value = -14;
        this.speechCompressor.knee.value = 12;
        this.speechCompressor.ratio.value = 3.2;
        this.speechCompressor.attack.value = 0.003;
        this.speechCompressor.release.value = 0.16;

        this.speechGain = this.ctx.createGain();
        this.speechGain.gain.value = this.voiceMuted ? 0 : 1.0;
        this.speechGain.connect(this.speechCompressor);
        this.speechCompressor.connect(this.ctx.destination);

        this.mixBus.connect(this.subTrim);
        this.subTrim.connect(this.clarityEq);
        this.clarityEq.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.buildNoiseBuffers(this.ctx);
        this.initContinuousLoops(this.ctx);
      } catch {
        this.ctx = null;
        return null;
      }
    }
    return this.ctx;
  }

  private buildNoiseBuffers(ctx: AudioContext) {
    // 1. Seamless normalized 6-second warm pink/brown noise buffer
    const length = Math.floor(ctx.sampleRate * 6.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      data[i] = b0 + b1 + b2 + b3 + white * 0.16;
    }
    const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.25), Math.floor(length / 8));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[i] = data[i] * t + data[length - fadeSamples + i] * (1 - t);
    }
    normalizeAudioBuffer(buffer, 0.88);
    this.noiseBuffer = buffer;

    // 2. Normalized micro-granular foley buffer (gravel, pebbles, water droplets)
    const gLen = Math.floor(ctx.sampleRate * 2.5);
    const gBuf = ctx.createBuffer(1, gLen, ctx.sampleRate);
    const gData = gBuf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < gLen; i++) {
      const white = Math.random() * 2 - 1;
      lp = lp * 0.72 + white * 0.28;
      const microGrain = Math.random() < 0.022 ? (Math.random() * 2 - 1) * 1.15 : 0;
      gData[i] = lp * 0.55 + white * 0.26 + microGrain * 0.5;
    }
    normalizeAudioBuffer(gBuf, 0.9);
    this.gritBuffer = gBuf;
  }

  private initContinuousLoops(ctx: AudioContext) {
    if (!this.mixBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Vehicle Engine + Exhaust Muffler + Road/Air Layer
    this.engShaper = ctx.createWaveShaper();
    this.engShaper.curve = this.warmDriveCurve;
    this.engShaper.oversample = '2x';

    this.engBodyFilter = ctx.createBiquadFilter();
    this.engBodyFilter.type = 'peaking';
    this.engBodyFilter.frequency.setValueAtTime(175, now);
    this.engBodyFilter.Q.setValueAtTime(1.25, now);
    this.engBodyFilter.gain.setValueAtTime(6.0, now);

    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.setValueAtTime(340, now);
    this.engFilter.Q.setValueAtTime(0.8, now);

    this.engGain = ctx.createGain();
    this.engGain.gain.setValueAtTime(0, now);

    this.engOscA = ctx.createOscillator();
    this.engOscA.type = 'sawtooth';
    this.engOscA.frequency.setValueAtTime(52, now);

    this.engOscB = ctx.createOscillator();
    this.engOscB.type = 'triangle';
    this.engOscB.frequency.setValueAtTime(104, now);

    const oscAGain = ctx.createGain();
    oscAGain.gain.value = 0.36;
    const oscBGain = ctx.createGain();
    oscBGain.gain.value = 0.44;

    this.engLfo = ctx.createOscillator();
    this.engLfo.type = 'sine';
    this.engLfo.frequency.setValueAtTime(12, now);
    this.engLfoGain = ctx.createGain();
    this.engLfoGain.gain.setValueAtTime(0, now);
    this.engLfo.connect(this.engLfoGain);
    this.engLfoGain.connect(this.engFilter.frequency);

    this.engOscA.connect(oscAGain);
    this.engOscB.connect(oscBGain);
    oscAGain.connect(this.engShaper);
    oscBGain.connect(this.engShaper);
    this.engShaper.connect(this.engBodyFilter);
    this.engBodyFilter.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.mixBus);

    this.engOscA.start(now);
    this.engOscB.start(now);
    this.engLfo.start(now);

    // Tire road roll / engine intake airflow noise
    this.engAirSrc = ctx.createBufferSource();
    this.engAirSrc.buffer = this.noiseBuffer;
    this.engAirSrc.loop = true;
    this.engAirFilter = ctx.createBiquadFilter();
    this.engAirFilter.type = 'bandpass';
    this.engAirFilter.frequency.setValueAtTime(420, now);
    this.engAirFilter.Q.setValueAtTime(0.65, now);
    this.engAirGain = ctx.createGain();
    this.engAirGain.gain.setValueAtTime(0, now);
    this.engAirSrc.connect(this.engAirFilter);
    this.engAirFilter.connect(this.engAirGain);
    this.engAirGain.connect(this.mixBus);
    this.engAirSrc.start(now, 1.1);

    // 2. Brake Tire Scrub / Screech Loop
    this.brakeSrc = ctx.createBufferSource();
    this.brakeSrc.buffer = this.noiseBuffer;
    this.brakeSrc.loop = true;
    this.brakeFilter = ctx.createBiquadFilter();
    this.brakeFilter.type = 'bandpass';
    this.brakeFilter.frequency.setValueAtTime(1750, now);
    this.brakeFilter.Q.setValueAtTime(3.6, now);
    this.brakeGain = ctx.createGain();
    this.brakeGain.gain.setValueAtTime(0, now);
    this.brakeSrc.connect(this.brakeFilter);
    this.brakeFilter.connect(this.brakeGain);
    this.brakeGain.connect(this.mixBus);
    this.brakeSrc.start(now, 0.4);

    // 3. Organic Mountain Breeze Loop with gust swell LFO
    this.breezeSrc = ctx.createBufferSource();
    this.breezeSrc.buffer = this.noiseBuffer;
    this.breezeSrc.loop = true;
    this.breezeFilter = ctx.createBiquadFilter();
    this.breezeFilter.type = 'bandpass';
    this.breezeFilter.frequency.setValueAtTime(480, now);
    this.breezeFilter.Q.setValueAtTime(0.7, now);
    this.breezeGain = ctx.createGain();
    this.breezeGain.gain.setValueAtTime(0, now);
    this.breezeLfo = ctx.createOscillator();
    this.breezeLfo.type = 'sine';
    this.breezeLfo.frequency.setValueAtTime(0.16, now);
    const breezeLfoGain = ctx.createGain();
    breezeLfoGain.gain.setValueAtTime(135, now);
    this.breezeLfo.connect(breezeLfoGain);
    breezeLfoGain.connect(this.breezeFilter.frequency);
    this.breezeSrc.connect(this.breezeFilter);
    this.breezeFilter.connect(this.breezeGain);
    this.breezeGain.connect(this.mixBus);
    this.breezeSrc.start(now, 2.3);
    this.breezeLfo.start(now);

    // 4. River & Phewa Lake Flowing Water Loop with wave swell LFO
    this.riverSrc = ctx.createBufferSource();
    this.riverSrc.buffer = this.noiseBuffer;
    this.riverSrc.loop = true;
    this.riverFilter = ctx.createBiquadFilter();
    this.riverFilter.type = 'bandpass';
    this.riverFilter.frequency.setValueAtTime(720, now);
    this.riverFilter.Q.setValueAtTime(0.6, now);
    this.riverGain = ctx.createGain();
    this.riverGain.gain.setValueAtTime(0, now);
    this.riverLfo = ctx.createOscillator();
    this.riverLfo.type = 'sine';
    this.riverLfo.frequency.setValueAtTime(0.25, now);
    const riverLfoGain = ctx.createGain();
    riverLfoGain.gain.setValueAtTime(185, now);
    this.riverLfo.connect(riverLfoGain);
    riverLfoGain.connect(this.riverFilter.frequency);
    this.riverSrc.connect(this.riverFilter);
    this.riverFilter.connect(this.riverGain);
    this.riverGain.connect(this.mixBus);
    this.riverSrc.start(now, 3.7);
    this.riverLfo.start(now);

    // 5. Monsoon Rain Ambience Loop
    this.rainSrc = ctx.createBufferSource();
    this.rainSrc.buffer = this.noiseBuffer;
    this.rainSrc.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.setValueAtTime(1750, now);
    this.rainFilter.Q.setValueAtTime(0.45, now);
    this.rainGain = ctx.createGain();
    this.rainGain.gain.setValueAtTime(0, now);
    this.rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.mixBus);
    this.rainSrc.start(now, 0.8);

    // 6. Distant Police Chopper Rotor Loop
    this.chopperSrc = ctx.createBufferSource();
    this.chopperSrc.buffer = this.noiseBuffer;
    this.chopperSrc.loop = true;
    this.chopperFilter = ctx.createBiquadFilter();
    this.chopperFilter.type = 'lowpass';
    this.chopperFilter.frequency.setValueAtTime(320, now);
    this.chopperGain = ctx.createGain();
    this.chopperGain.gain.setValueAtTime(0, now);
    this.chopperLfo = ctx.createOscillator();
    this.chopperLfo.type = 'sine';
    this.chopperLfo.frequency.setValueAtTime(11.5, now);
    const chopperLfoGain = ctx.createGain();
    chopperLfoGain.gain.setValueAtTime(190, now);
    this.chopperLfo.connect(chopperLfoGain);
    chopperLfoGain.connect(this.chopperFilter.frequency);
    this.chopperSrc.connect(this.chopperFilter);
    this.chopperFilter.connect(this.chopperGain);
    this.chopperGain.connect(this.mixBus);
    this.chopperSrc.start(now, 4.2);
    this.chopperLfo.start(now);

    // 7. Continuous Real Police Cruiser PA Megaphone Siren (Wail / Yelp / Hi-Lo)
    const sirenShaper = ctx.createWaveShaper();
    sirenShaper.curve = makeWarmDriveCurve(2.55);
    sirenShaper.oversample = '2x';

    const sirenHp = ctx.createBiquadFilter();
    sirenHp.type = 'highpass';
    sirenHp.frequency.setValueAtTime(410, now);
    sirenHp.Q.setValueAtTime(0.75, now);

    const sirenHornPeak = ctx.createBiquadFilter();
    sirenHornPeak.type = 'peaking';
    sirenHornPeak.frequency.setValueAtTime(1280, now);
    sirenHornPeak.Q.setValueAtTime(1.7, now);
    sirenHornPeak.gain.setValueAtTime(8.5, now);

    this.sirenLp = ctx.createBiquadFilter();
    this.sirenLp.type = 'lowpass';
    this.sirenLp.frequency.setValueAtTime(3000, now);
    this.sirenLp.Q.setValueAtTime(0.85, now);

    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.setValueAtTime(0, now);

    this.sirenOscA = ctx.createOscillator();
    this.sirenOscA.type = 'sawtooth';
    this.sirenOscA.frequency.setValueAtTime(960, now);

    this.sirenOscB = ctx.createOscillator();
    this.sirenOscB.type = 'triangle';
    this.sirenOscB.frequency.setValueAtTime(480, now);

    this.sirenOscC = ctx.createOscillator();
    this.sirenOscC.type = 'sine';
    this.sirenOscC.frequency.setValueAtTime(1920, now);

    const mixA = ctx.createGain();
    mixA.gain.value = 0.56;
    const mixB = ctx.createGain();
    mixB.gain.value = 0.34;
    const mixC = ctx.createGain();
    mixC.gain.value = 0.16;

    this.sirenLfo = ctx.createOscillator();
    this.sirenLfo.type = 'triangle';
    this.sirenLfo.frequency.setValueAtTime(0.36, now);

    this.sirenLfoGainA = ctx.createGain();
    this.sirenLfoGainA.gain.setValueAtTime(340, now);
    this.sirenLfoGainB = ctx.createGain();
    this.sirenLfoGainB.gain.setValueAtTime(170, now);
    this.sirenLfoGainC = ctx.createGain();
    this.sirenLfoGainC.gain.setValueAtTime(680, now);

    this.sirenLfo.connect(this.sirenLfoGainA);
    this.sirenLfo.connect(this.sirenLfoGainB);
    this.sirenLfo.connect(this.sirenLfoGainC);
    this.sirenLfoGainA.connect(this.sirenOscA.frequency);
    this.sirenLfoGainB.connect(this.sirenOscB.frequency);
    this.sirenLfoGainC.connect(this.sirenOscC.frequency);

    this.sirenOscA.connect(mixA);
    this.sirenOscB.connect(mixB);
    this.sirenOscC.connect(mixC);
    mixA.connect(sirenShaper);
    mixB.connect(sirenShaper);
    mixC.connect(sirenShaper);
    sirenShaper.connect(sirenHp);
    sirenHp.connect(sirenHornPeak);
    sirenHornPeak.connect(this.sirenLp);
    this.sirenLp.connect(this.sirenGain);
    this.sirenGain.connect(this.mixBus);

    this.sirenOscA.start(now);
    this.sirenOscB.start(now);
    this.sirenOscC.start(now);
    this.sirenLfo.start(now);
  }

  public unlock(): void {
    this.audioUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  public setMuted(sfx: boolean, voice: boolean, _music?: boolean): void {
    this.sfxMuted = Boolean(sfx);
    this.voiceMuted = Boolean(voice);
    if (this.voiceMuted) {
      this.voicePlaybackGen += 1;
      this.stopActiveSpeech();
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.96, now, 0.04);
    }
    if (this.speechGain) {
      this.speechGain.gain.setTargetAtTime(this.voiceMuted ? 0 : 1.0, now, 0.03);
    }
    if (this.sfxMuted) {
      this.engGain?.gain.setTargetAtTime(0, now, 0.03);
      this.engAirGain?.gain.setTargetAtTime(0, now, 0.03);
      this.brakeGain?.gain.setTargetAtTime(0, now, 0.03);
      this.breezeGain?.gain.setTargetAtTime(0, now, 0.04);
      this.riverGain?.gain.setTargetAtTime(0, now, 0.04);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.04);
      this.chopperGain?.gain.setTargetAtTime(0, now, 0.04);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.03);
    }
  }

  public subscribeSubtitles(fn: SubtitleListener): () => void {
    this.subtitleListeners.add(fn);
    return () => {
      this.subtitleListeners.delete(fn);
    };
  }

  public subscribeVoiceError(fn: VoiceErrorListener): () => void {
    this.voiceErrorListeners.add(fn);
    return () => {
      this.voiceErrorListeners.delete(fn);
    };
  }

  private emitSubtitle(event: NepaliSubtitleEvent): void {
    this.subtitleListeners.forEach((fn) => {
      try {
        fn(event);
      } catch {
        // ignore listener errors
      }
    });
  }

  private emitVoiceError(error: string | null): void {
    this.voiceErrorListeners.forEach((fn) => {
      try {
        fn(error);
      } catch {
        // ignore listener errors
      }
    });
  }

  private stopActiveSpeech(): void {
    this.isSpeaking = false;
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }
    if (this.activeVoiceEl) {
      try {
        this.activeVoiceEl.pause();
        this.activeVoiceEl.src = '';
      } catch {
        // ignore
      }
      this.activeVoiceEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private pickVoiceProfile(
    speaker: string,
    explicitVoice?: string,
    explicitStyle?: string
  ): { voiceName: string; style: string } {
    const s = speaker.toLowerCase();
    let voiceName = explicitVoice || 'Puck';
    let style =
      explicitStyle ||
      'Expressive, natural native Kathmandu Nepali speaker with clear conversational delivery.';

    if (!explicitVoice) {
      if (s.includes('police') || s.includes('guard')) {
        voiceName = 'Fenrir';
        style =
          explicitStyle ||
          'Firm, authoritative Nepali police officer shouting commands clearly in Kathmandu.';
      } else if (s.includes('didi') || s.includes('aama') || s.includes('sister')) {
        voiceName = s.includes('college') ? 'Zephyr' : 'Kore';
        style =
          explicitStyle ||
          'Natural, expressive native Nepali woman from Kathmandu speaking warmly and clearly.';
      } else if (s.includes('baje') || s.includes('sahuji')) {
        voiceName = 'Charon';
        style =
          explicitStyle ||
          'Grounded, experienced older Nepali man speaking expressive Kathmandu Nepali.';
      } else if (s.includes('driver')) {
        voiceName = 'Puck';
        style =
          explicitStyle ||
          'Animated Kathmandu street driver reacting loudly and naturally in Nepali.';
      } else {
        voiceName = 'Puck';
      }
    }
    return { voiceName, style };
  }

  private playDecodedSpeechBuffer(buffer: AudioBuffer, gen: number): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.speechGain || this.voiceMuted || gen !== this.voicePlaybackGen) {
      return false;
    }
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.speechGain);
      this.activeVoiceSource = src;
      this.isSpeaking = true;
      src.onended = () => {
        if (this.activeVoiceSource === src) {
          this.activeVoiceSource = null;
        }
        if (gen === this.voicePlaybackGen) {
          this.isSpeaking = false;
        }
      };
      src.start();
      return true;
    } catch {
      this.isSpeaking = false;
      return false;
    }
  }

  private playBase64WavFallback(base64Audio: string, gen: number): boolean {
    if (typeof Audio === 'undefined' || this.voiceMuted || gen !== this.voicePlaybackGen) {
      return false;
    }
    try {
      const el = new Audio(`data:audio/wav;base64,${base64Audio}`);
      el.volume = 0.95;
      this.activeVoiceEl = el;
      this.isSpeaking = true;
      el.onended = () => {
        if (this.activeVoiceEl === el) this.activeVoiceEl = null;
        if (gen === this.voicePlaybackGen) this.isSpeaking = false;
      };
      el.onerror = () => {
        if (this.activeVoiceEl === el) this.activeVoiceEl = null;
        if (gen === this.voicePlaybackGen) this.isSpeaking = false;
      };
      void el.play().catch(() => {
        if (gen === this.voicePlaybackGen) this.isSpeaking = false;
      });
      return true;
    } catch {
      this.isSpeaking = false;
      return false;
    }
  }

  private speakWebSpeechFallback(nepali: string, roman: string, gen: number): void {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      this.voiceMuted ||
      gen !== this.voicePlaybackGen
    ) {
      return;
    }
    try {
      const synth = window.speechSynthesis;
      const voices = synth.getVoices();
      const nepaliVoice = voices.find((v) => /ne[-_]?np/i.test(v.lang));
      const hindiVoice = voices.find((v) => /hi[-_]?in/i.test(v.lang));
      const utter = new SpeechSynthesisUtterance(nepaliVoice || hindiVoice ? nepali : roman);
      utter.lang = nepaliVoice ? nepaliVoice.lang : hindiVoice ? hindiVoice.lang : 'en-IN';
      if (nepaliVoice) utter.voice = nepaliVoice;
      else if (hindiVoice) utter.voice = hindiVoice;
      utter.rate = 1.02;
      utter.pitch = 1.0;
      utter.volume = 0.95;
      this.isSpeaking = true;
      utter.onend = () => {
        if (gen === this.voicePlaybackGen) this.isSpeaking = false;
      };
      utter.onerror = () => {
        if (gen === this.voicePlaybackGen) this.isSpeaking = false;
      };
      synth.speak(utter);
    } catch {
      if (gen === this.voicePlaybackGen) this.isSpeaking = false;
    }
  }

  // Background Newari song stays disabled per earlier user instruction
  public startFolkMusic(): void {}
  public stopFolkMusic(): void {}

  public speakNepali(
    speaker: string,
    nepali: string,
    roman: string,
    opts?: { priority?: boolean; voiceName?: string; style?: string }
  ): void {
    if (this.voiceMuted) return;
    const text = nepali.trim();
    if (!text) return;

    const now = performance.now();
    const priority = Boolean(opts?.priority);
    const dedupeKey = `${speaker}::${text}`;
    if (!priority) {
      if (this.isSpeaking || now - this.lastSpokeAt < 1800) return;
      if (dedupeKey === this.lastSpokeKey && now - this.lastSpokeKeyAt < 5000) return;
    }

    this.lastSpokeAt = now;
    this.lastSpokeKey = dedupeKey;
    this.lastSpokeKeyAt = now;

    this.voicePlaybackGen += 1;
    const gen = this.voicePlaybackGen;
    this.stopActiveSpeech();

    this.emitSubtitle({
      id: ++this.subtitleSeq,
      speaker,
      nepali: text,
      roman,
    });

    const ctx = this.ensureContext(true);
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const { voiceName, style } = this.pickVoiceProfile(speaker, opts?.voiceName, opts?.style);
    const cacheKey = `${voiceName}::${text}`;

    const cachedBuf = this.ttsBufferCache.get(cacheKey);
    if (cachedBuf && ctx) {
      if (this.playDecodedSpeechBuffer(cachedBuf, gen)) {
        this.emitVoiceError(null);
        return;
      }
    }

    const cachedB64 = this.ttsBase64Cache.get(cacheKey);
    if (cachedB64) {
      if (ctx) {
        void (async () => {
          try {
            const bytes = Uint8Array.from(atob(cachedB64), (c) => c.charCodeAt(0));
            const buf = await ctx.decodeAudioData(bytes.buffer.slice(0));
            this.ttsBufferCache.set(cacheKey, buf);
            if (!this.playDecodedSpeechBuffer(buf, gen)) {
              this.playBase64WavFallback(cachedB64, gen);
            }
          } catch {
            this.playBase64WavFallback(cachedB64, gen);
          }
        })();
      } else {
        this.playBase64WavFallback(cachedB64, gen);
      }
      return;
    }

    this.isSpeaking = true;
    void (async () => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceName, style }),
        });

        if (gen !== this.voicePlaybackGen || this.voiceMuted) return;

        if (!res.ok) {
          let errMsg = `Voice server error (${res.status})`;
          const errJson = await safeParseJsonResponse<{ error?: string }>(res);
          if (errJson?.error) errMsg = errJson.error;
          this.emitVoiceError(errMsg);
          this.speakWebSpeechFallback(text, roman, gen);
          return;
        }

        const payload = await safeParseJsonResponse<{ audioBase64?: string }>(res);
        const audioBase64 = payload?.audioBase64;
        if (!audioBase64 || gen !== this.voicePlaybackGen || this.voiceMuted) {
          if (gen === this.voicePlaybackGen) this.isSpeaking = false;
          return;
        }

        this.emitVoiceError(null);
        this.ttsBase64Cache.set(cacheKey, audioBase64);

        const activeCtx = this.ensureContext(true);
        if (activeCtx) {
          if (activeCtx.state === 'suspended') {
            await activeCtx.resume().catch(() => {});
          }
          try {
            const bytes = Uint8Array.from(atob(audioBase64), (c) => c.charCodeAt(0));
            const decoded = await activeCtx.decodeAudioData(bytes.buffer.slice(0));
            this.ttsBufferCache.set(cacheKey, decoded);
            if (this.playDecodedSpeechBuffer(decoded, gen)) return;
          } catch {
            // fallback to HTMLAudioElement below
          }
        }
        if (!this.playBase64WavFallback(audioBase64, gen)) {
          this.speakWebSpeechFallback(text, roman, gen);
        }
      } catch {
        if (gen === this.voicePlaybackGen && !this.voiceMuted) {
          this.speakWebSpeechFallback(text, roman, gen);
        }
      }
    })();
  }

  public setRainAmbiance(active: boolean): void {
    if (!this.ctx || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const target = !this.sfxMuted && active ? 0.11 : 0;
    this.rainGain.gain.setTargetAtTime(target, now, 0.35);
  }

  public setOutdoorSkyBirds(active: boolean, aircraftAltitude = 0, indoors = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.breezeGain || !this.breezeFilter) return;
    const now = ctx.currentTime;
    if (!active || this.sfxMuted || ctx.state !== 'running') {
      this.breezeGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const windGain = indoors ? 0.008 : aircraftAltitude > 12 ? 0.085 : 0.038;
    const windFreq = indoors ? 260 : aircraftAltitude > 12 ? 640 : 470;
    this.breezeGain.gain.setTargetAtTime(windGain, now, 0.25);
    this.breezeFilter.frequency.setTargetAtTime(clampFreq(windFreq), now, 0.3);

    // Authentic clear Nepali bird calls outdoors (bulbul warble, sparrow chatter, koel)
    if (!indoors && aircraftAltitude < 28) {
      const perfNow = performance.now();
      if (this.nextBirdChirpAt === 0) {
        this.nextBirdChirpAt = perfNow + 800 + Math.random() * 1200;
      } else if (perfNow >= this.nextBirdChirpAt) {
        this.nextBirdChirpAt = perfNow + 2300 + Math.random() * 3200;
        this.playBirdChirp();
      }
    }
  }

  private playBirdChirp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const roll = Math.random();

    if (roll < 0.28) {
      // Clear melodic Himalayan Koel / Cuckoo ("ku-hu...")
      const base = 710 + Math.random() * 90;
      [0, 0.24].forEach((offset, idx) => {
        const t0 = now + offset;
        const dur = idx === 0 ? 0.15 : 0.25;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const fStart = idx === 0 ? base * 0.94 : base * 1.18;
        const fEnd = idx === 0 ? base * 1.04 : base * 0.96;
        osc.frequency.setValueAtTime(clampFreq(fStart), t0);
        osc.frequency.exponentialRampToValueAtTime(clampFreq(fEnd), t0 + dur);

        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.082, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(g);
        g.connect(this.mixBus!);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      });
      return;
    }

    // Crisp Bulbul / Sparrow syrinx FM warble
    const notes = 2 + Math.floor(Math.random() * 3);
    const baseHz = 2150 + Math.random() * 950;
    const trillRate = 34 + Math.random() * 24;

    let cursor = now;
    for (let i = 0; i < notes; i++) {
      const dur = 0.07 + Math.random() * 0.045;
      const t0 = cursor;
      cursor += dur + 0.032 + Math.random() * 0.05;

      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const env = ctx.createGain();
      const bp = ctx.createBiquadFilter();

      carrier.type = 'sine';
      const noteHz = clampFreq(baseHz * (0.9 + Math.random() * 0.28));
      const endHz = clampFreq(noteHz * (Math.random() > 0.45 ? 1.24 : 0.82));
      carrier.frequency.setValueAtTime(noteHz, t0);
      carrier.frequency.exponentialRampToValueAtTime(endHz, t0 + dur);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(trillRate, t0);
      modGain.gain.setValueAtTime(noteHz * 0.085, t0);
      mod.connect(modGain);
      modGain.connect(carrier.frequency);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(clampFreq(noteHz * 1.1), t0);
      bp.Q.setValueAtTime(1.0, t0);

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.078 + Math.random() * 0.024, t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      carrier.connect(bp);
      bp.connect(env);
      env.connect(this.mixBus);

      carrier.start(t0);
      mod.start(t0);
      carrier.stop(t0 + dur + 0.02);
      mod.stop(t0 + dur + 0.02);
    }
  }

  public updateRiverAmbience(distanceMeters: number, active = true): void {
    const ctx = this.ctx;
    if (!ctx || !this.riverGain || !this.riverFilter) return;
    const now = ctx.currentTime;
    if (!active || this.sfxMuted || ctx.state !== 'running' || distanceMeters > 40) {
      this.riverGain.gain.setTargetAtTime(0, now, 0.22);
      return;
    }
    const proximity = Math.max(0, Math.min(1, 1 - distanceMeters / 40));
    const gain = proximity * proximity * 0.14;
    const freq = 580 + proximity * 460;
    this.riverGain.gain.setTargetAtTime(clampGain(gain), now, 0.18);
    this.riverFilter.frequency.setTargetAtTime(clampFreq(freq), now, 0.2);
  }

  public setPoliceChopperAudio(active: boolean, distRatio = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.chopperGain) return;
    const now = ctx.currentTime;
    if (!active || this.sfxMuted || ctx.state !== 'running') {
      this.chopperGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    const prox = Math.max(0, Math.min(1, 1 - distRatio));
    this.chopperGain.gain.setTargetAtTime(prox * 0.11, now, 0.14);
  }

  public updateVehicleEngine(
    kind: string | null,
    speedRatio: number,
    braking: boolean,
    active: boolean,
    altitude = 0
  ): void {
    const ctx = this.ctx;
    if (
      !ctx ||
      !this.engOscA ||
      !this.engOscB ||
      !this.engBodyFilter ||
      !this.engFilter ||
      !this.engGain ||
      !this.engLfo ||
      !this.engLfoGain ||
      !this.engAirFilter ||
      !this.engAirGain ||
      !this.brakeGain
    ) {
      return;
    }
    const now = ctx.currentTime;
    const sr = Math.max(0, Math.min(1, Number.isFinite(speedRatio) ? speedRatio : 0));

    if (!active || !kind || this.sfxMuted || ctx.state !== 'running') {
      this.engGain.gain.setTargetAtTime(0, now, 0.06);
      this.engAirGain.gain.setTargetAtTime(0, now, 0.06);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.04);
      this.lastEngineKind = null;
      return;
    }

    if (kind === 'boat') {
      // Clear Phewa Tal water lap + crisp wooden oar paddling strokes
      this.engOscA.type = 'sine';
      this.engOscB.type = 'triangle';
      this.engOscA.frequency.setTargetAtTime(clampFreq(68 + sr * 24), now, 0.09);
      this.engOscB.frequency.setTargetAtTime(clampFreq(136 + sr * 38), now, 0.09);
      this.engFilter.frequency.setTargetAtTime(220, now, 0.08);
      this.engLfoGain.gain.setTargetAtTime(0, now, 0.08);
      this.engGain.gain.setTargetAtTime(0.025 + sr * 0.03, now, 0.1);

      this.engAirFilter.frequency.setTargetAtTime(clampFreq(460 + sr * 540), now, 0.1);
      this.engAirGain.gain.setTargetAtTime(0.028 + sr * 0.075, now, 0.1);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.04);

      if (sr > 0.08) {
        const perfNow = performance.now();
        const strokeInterval = 960 - sr * 440;
        if (perfNow - this.lastOarSplashAt >= strokeInterval) {
          this.lastOarSplashAt = perfNow;
          this.playBoatOarSplash(sr);
        }
      }
      this.lastEngineKind = kind;
      return;
    }

    if (this.lastEngineKind !== kind) {
      this.engOscA.type = kind === 'helicopter' ? 'triangle' : 'sawtooth';
      this.engOscB.type = 'triangle';
      this.lastEngineKind = kind;
    }

    let baseHz = 46;
    let maxHz = 124;
    let cutoff = 320;
    let bodyHz = 165;
    let lfoHz = 14;
    let lfoDepth = 26;
    let targetGain = 0.135;
    let airFreq = 420;
    let airGain = 0.03 + sr * 0.065;

    switch (kind) {
      case 'scooter':
        baseHz = 62;
        maxHz = 138;
        bodyHz = 195;
        cutoff = 360 + sr * 380;
        lfoHz = 16 + sr * 18;
        lfoDepth = 28;
        targetGain = 0.11 + sr * 0.065;
        airFreq = 520 + sr * 420;
        airGain = 0.022 + sr * 0.05;
        break;
      case 'motorbike':
        baseHz = 52;
        maxHz = 152;
        bodyHz = 180;
        cutoff = 340 + sr * 480;
        lfoHz = 17 + sr * 20;
        lfoDepth = 38;
        targetGain = 0.135 + sr * 0.075;
        airFreq = 460 + sr * 480;
        airGain = 0.026 + sr * 0.06;
        break;
      case 'safa_tempo':
        baseHz = 66;
        maxHz = 132;
        bodyHz = 210;
        cutoff = 380 + sr * 320;
        lfoHz = 14 + sr * 12;
        lfoDepth = 24;
        targetGain = 0.095 + sr * 0.055;
        airFreq = 540 + sr * 340;
        airGain = 0.024 + sr * 0.048;
        break;
      case 'sajha_bus':
        baseHz = 38;
        maxHz = 88;
        bodyHz = 140;
        cutoff = 250 + sr * 260;
        lfoHz = 12 + sr * 14;
        lfoDepth = 32;
        targetGain = 0.165 + sr * 0.085;
        airFreq = 340 + sr * 320;
        airGain = 0.035 + sr * 0.075;
        break;
      case 'car':
        baseHz = 46;
        maxHz = 120;
        bodyHz = 165;
        cutoff = 290 + sr * 390;
        lfoHz = 14 + sr * 16;
        lfoDepth = 26;
        targetGain = 0.125 + sr * 0.072;
        airFreq = 420 + sr * 560;
        airGain = 0.028 + sr * 0.075;
        break;
      case 'police_car':
        baseHz = 40;
        maxHz = 134;
        bodyHz = 148;
        cutoff = 315 + sr * 450;
        lfoHz = 15 + sr * 18;
        lfoDepth = 34;
        targetGain = 0.148 + sr * 0.088;
        airFreq = 440 + sr * 620;
        airGain = 0.034 + sr * 0.085;
        break;
      case 'plane':
        baseHz = 58 + Math.min(16, altitude * 0.3);
        maxHz = 128;
        bodyHz = 185;
        cutoff = 360 + sr * 440;
        lfoHz = 20 + sr * 14;
        lfoDepth = 44;
        targetGain = 0.13 + sr * 0.072;
        airFreq = 640 + sr * 520;
        airGain = 0.045 + sr * 0.095;
        break;
      case 'helicopter':
        baseHz = 44;
        maxHz = 92;
        bodyHz = 145;
        cutoff = 310 + sr * 280;
        lfoHz = 11.8 + sr * 5.2;
        lfoDepth = 160;
        targetGain = 0.155 + sr * 0.072;
        airFreq = 440 + sr * 420;
        airGain = 0.06 + sr * 0.088;
        break;
    }

    const freqA = clampFreq(baseHz + (maxHz - baseHz) * sr);
    const freqB = clampFreq(freqA * (kind === 'sajha_bus' ? 1.5 : 2.0));
    this.engOscA.frequency.setTargetAtTime(freqA, now, 0.06);
    this.engOscB.frequency.setTargetAtTime(freqB, now, 0.06);
    this.engBodyFilter.frequency.setTargetAtTime(clampFreq(bodyHz), now, 0.08);
    this.engFilter.frequency.setTargetAtTime(clampFreq(cutoff), now, 0.07);
    this.engLfo.frequency.setTargetAtTime(clampFreq(Math.max(4, lfoHz)), now, 0.08);
    this.engLfoGain.gain.setTargetAtTime(lfoDepth, now, 0.08);
    this.engGain.gain.setTargetAtTime(clampGain(targetGain), now, 0.07);

    this.engAirFilter.frequency.setTargetAtTime(clampFreq(airFreq), now, 0.08);
    this.engAirGain.gain.setTargetAtTime(clampGain(airGain), now, 0.08);

    const isAir = (kind === 'plane' || kind === 'helicopter') && altitude > 0.6;
    const brakeTarget = !isAir && braking && sr > 0.14 ? Math.min(0.095, sr * 0.11) : 0;
    this.brakeGain.gain.setTargetAtTime(brakeTarget, now, 0.04);
  }

  private playBoatOarSplash(speedRatio: number): void {
    const ctx = this.ctx;
    const buf = this.gritBuffer ?? this.noiseBuffer;
    if (!ctx || !this.mixBus || !buf || this.sfxMuted) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(360, now + 0.25);
    filter.Q.setValueAtTime(0.85, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 + speedRatio * 0.11, now + 0.036);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.mixBus);
    src.start(now, Math.random() * 1.4, 0.3);

    if (this.noiseBuffer) {
      const thudSrc = ctx.createBufferSource();
      thudSrc.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, now);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.001, now);
      tg.gain.linearRampToValueAtTime(0.06, now + 0.01);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      thudSrc.connect(lp);
      lp.connect(tg);
      tg.connect(this.mixBus);
      thudSrc.start(now, Math.random() * 2.5, 0.11);
    }
  }

  /**
   * Clear, punchy, unmistakable natural human footsteps balanced for both
   * mobile speakers and headphones (heel strike + wood/stone/grit forefoot scuff).
   */
  public playFootstep(surface: FootstepSurface = 'asphalt', running = false): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || !this.noiseBuffer || this.sfxMuted || ctx.state !== 'running') {
      return;
    }

    const perfNow = performance.now();
    if (perfNow - this.lastFootstepAt < 135) return;
    this.lastFootstepAt = perfNow;

    this.footSide = 1 - this.footSide;
    const sideShift = this.footSide === 0 ? 0.94 : 1.06;
    const jitter = 0.94 + Math.random() * 0.12;
    const pitchScale = sideShift * jitter;

    const now = ctx.currentTime;
    const gainScale = (running ? 1.25 : 0.92) * (this.footSide === 0 ? 0.96 : 1.04);
    const gritSrcBuf = this.gritBuffer ?? this.noiseBuffer;

    if (surface === 'water') {
      const src = ctx.createBufferSource();
      src.buffer = gritSrcBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(clampFreq(1150 * pitchScale), now);
      bp.frequency.exponentialRampToValueAtTime(380, now + 0.17);
      bp.Q.setValueAtTime(0.8, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16 * gainScale, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.mixBus);
      src.start(now, Math.random() * 1.4, 0.21);
      return;
    }

    // STAGE 1: Audible, warm heel weight thump (240–340Hz works cleanly on phone speakers too)
    const heelSrc = ctx.createBufferSource();
    heelSrc.buffer = this.noiseBuffer;
    const heelLp = ctx.createBiquadFilter();
    heelLp.type = 'lowpass';
    const heelCutoff =
      surface === 'pier'
        ? 280
        : surface === 'grass'
          ? 240
          : surface === 'indoor'
            ? 360
            : 320;
    heelLp.frequency.setValueAtTime(clampFreq(heelCutoff * pitchScale), now);
    heelLp.Q.setValueAtTime(surface === 'pier' ? 2.2 : 1.2, now);

    const heelGain = ctx.createGain();
    const heelAmp =
      (surface === 'grass' ? 0.2 : surface === 'pier' ? 0.3 : 0.26) * gainScale;
    heelGain.gain.setValueAtTime(0.001, now);
    heelGain.gain.linearRampToValueAtTime(heelAmp, now + 0.003);
    heelGain.gain.exponentialRampToValueAtTime(0.0001, now + (surface === 'pier' ? 0.068 : 0.048));

    heelSrc.connect(heelLp);
    heelLp.connect(heelGain);
    heelGain.connect(this.mixBus);
    heelSrc.start(now, Math.random() * 4.2, 0.09);

    // STAGE 1B: Crisp surface resonance tap (wooden dock / stone tile / asphalt snap)
    const bodySrc = ctx.createBufferSource();
    bodySrc.buffer = this.noiseBuffer;
    const bodyBp = ctx.createBiquadFilter();
    bodyBp.type = 'bandpass';
    const bodyHz =
      surface === 'pier'
        ? 360
        : surface === 'indoor'
          ? 760
          : surface === 'grass'
            ? 540
            : 660;
    bodyBp.frequency.setValueAtTime(clampFreq(bodyHz * pitchScale), now);
    bodyBp.Q.setValueAtTime(surface === 'pier' ? 3.0 : surface === 'indoor' ? 1.8 : 1.3, now);

    const bodyGain = ctx.createGain();
    const bodyAmp =
      (surface === 'pier' ? 0.16 : surface === 'grass' ? 0.075 : 0.13) * gainScale;
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(bodyAmp, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + (surface === 'pier' ? 0.072 : 0.042));

    bodySrc.connect(bodyBp);
    bodyBp.connect(bodyGain);
    bodyGain.connect(this.mixBus);
    bodySrc.start(now, Math.random() * 4.2, 0.09);

    // STAGE 2: Crisp forefoot roll / grit / grass scuff (~24ms after heel)
    const toeDelay = running ? 0.018 : 0.025;
    const toeAt = now + toeDelay;
    const toeSrc = ctx.createBufferSource();
    toeSrc.buffer = gritSrcBuf;
    const toeBp = ctx.createBiquadFilter();
    toeBp.type = 'bandpass';
    const toeHz =
      surface === 'grass'
        ? 1450
        : surface === 'pier'
          ? 1100
          : surface === 'indoor'
            ? 1850
            : 2350;
    toeBp.frequency.setValueAtTime(clampFreq(toeHz * pitchScale), toeAt);
    toeBp.Q.setValueAtTime(surface === 'grass' ? 0.75 : 1.1, toeAt);

    const toeGain = ctx.createGain();
    const toeAmp =
      (surface === 'grass' ? 0.115 : surface === 'asphalt' ? 0.088 : 0.072) * gainScale;
    const toeDur = surface === 'grass' ? 0.075 : 0.04;
    toeGain.gain.setValueAtTime(0.0005, toeAt);
    toeGain.gain.linearRampToValueAtTime(toeAmp, toeAt + 0.005);
    toeGain.gain.exponentialRampToValueAtTime(0.0001, toeAt + toeDur);

    toeSrc.connect(toeBp);
    toeBp.connect(toeGain);
    toeGain.connect(this.mixBus);
    toeSrc.start(toeAt, Math.random() * 1.6, toeDur + 0.02);
  }

  /**
   * Crisp, tactile wood/stone UI tap.
   */
  public playUiClick(kind: 'play' | 'setting' | 'default' = 'default'): void {
    this.audioUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.mixBus || this.sfxMuted) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(kind === 'play' ? 1450 : 1120, now);
      bp.Q.setValueAtTime(2.2, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.mixBus);
      src.start(now, Math.random() * 3.5, 0.05);
    }

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    const startHz = kind === 'play' ? 460 : 360;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(startHz * 0.62, now + 0.048);
    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(kind === 'play' ? 0.11 : 0.085, now + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(og);
    og.connect(this.mixBus);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /**
   * Loud, crisp, unmistakable realistic Nepali road horns (car, Sajha bus air-horn,
   * bike/scooter piezo disc, tempo, police horn, Phewa boat bell, aircraft chime).
   */
  public playVehicleHorn(kind = 'car'): void {
    this.unlock();
    const ctx = this.ensureContext(true);
    if (!ctx || !this.mixBus || this.sfxMuted) return;
    const now = ctx.currentTime;

    // 1. Phewa Tal Brass Boat Bell
    if (kind === 'boat') {
      if (this.noiseBuffer) {
        const tap = ctx.createBufferSource();
        tap.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400, now);
        bp.Q.setValueAtTime(1.8, now);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(0.12, now);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
        tap.connect(bp);
        bp.connect(tg);
        tg.connect(this.mixBus);
        tap.start(now, 0.2, 0.035);
      }

      const bellPartials: Array<[number, number, number]> = [
        [740, 0.19, 0.62],
        [1482, 0.1, 0.42],
        [2045, 0.065, 0.3],
        [2810, 0.038, 0.18],
      ];
      bellPartials.forEach(([hz, amp, decay]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
        osc.connect(g);
        g.connect(this.mixBus!);
        osc.start(now);
        osc.stop(now + decay + 0.03);
      });
      return;
    }

    // 2. Plane / Helicopter cockpit chime horn
    if (kind === 'plane' || kind === 'helicopter') {
      [587.33, 880].forEach((hz, idx) => {
        const t0 = now + idx * 0.13;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.17, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        osc.connect(g);
        g.connect(this.mixBus!);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      });
      return;
    }

    // 3. Police Cruiser Dual Air-Horn + Phaser Chirp
    if (kind === 'police_car') {
      const airTones = [185, 233.1, 370];
      [0, 0.22].forEach((offset) => {
        const t0 = now + offset;
        const burstDur = offset === 0 ? 0.16 : 0.26;
        if (this.noiseBuffer) {
          const air = ctx.createBufferSource();
          air.buffer = this.noiseBuffer;
          const airBp = ctx.createBiquadFilter();
          airBp.type = 'bandpass';
          airBp.frequency.setValueAtTime(1750, t0);
          airBp.Q.setValueAtTime(1.1, t0);
          const airGain = ctx.createGain();
          airGain.gain.setValueAtTime(0.001, t0);
          airGain.gain.linearRampToValueAtTime(0.11, t0 + 0.012);
          airGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
          air.connect(airBp);
          airBp.connect(airGain);
          airGain.connect(this.mixBus!);
          air.start(t0, Math.random() * 2, 0.095);
        }

        const shaper = ctx.createWaveShaper();
        shaper.curve = this.warmDriveCurve;
        const hornPeak = ctx.createBiquadFilter();
        hornPeak.type = 'peaking';
        hornPeak.frequency.setValueAtTime(980, t0);
        hornPeak.Q.setValueAtTime(1.5, t0);
        hornPeak.gain.setValueAtTime(7.5, t0);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2450, t0);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.28, t0 + 0.012);
        gain.gain.setValueAtTime(0.26, t0 + burstDur - 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + burstDur);

        shaper.connect(hornPeak);
        hornPeak.connect(lp);
        lp.connect(gain);
        gain.connect(this.mixBus!);

        airTones.forEach((hz, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(clampFreq(hz * 0.96), t0);
          osc.frequency.exponentialRampToValueAtTime(clampFreq(hz), t0 + 0.014);
          const tm = ctx.createGain();
          tm.gain.value = idx === 0 ? 0.45 : idx === 1 ? 0.36 : 0.19;
          osc.connect(tm);
          tm.connect(shaper);
          osc.start(t0);
          osc.stop(t0 + burstDur + 0.03);
        });
      });
      return;
    }

    const isBus = kind === 'sajha_bus';
    const isBike = kind === 'scooter' || kind === 'motorbike';
    const isTempo = kind === 'safa_tempo';

    const tones = isBus
      ? [164.8, 207.7]
      : isBike
        ? kind === 'scooter'
          ? [518, 652]
          : [438, 552]
        : isTempo
          ? [466, 587]
          : [392, 494];

    const bursts = isBike || isTempo ? [0, 0.13] : [0];
    const dur = isBus ? 0.38 : isBike ? 0.095 : isTempo ? 0.105 : 0.26;

    for (const offset of bursts) {
      const t0 = now + offset;

      if (isBus && this.noiseBuffer) {
        const air = ctx.createBufferSource();
        air.buffer = this.noiseBuffer;
        const airBp = ctx.createBiquadFilter();
        airBp.type = 'bandpass';
        airBp.frequency.setValueAtTime(1550, t0);
        airBp.Q.setValueAtTime(1.1, t0);
        const airGain = ctx.createGain();
        airGain.gain.setValueAtTime(0.001, t0);
        airGain.gain.linearRampToValueAtTime(0.11, t0 + 0.012);
        airGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
        air.connect(airBp);
        airBp.connect(airGain);
        airGain.connect(this.mixBus);
        air.start(t0, Math.random() * 2, 0.085);
      }

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.warmDriveCurve;

      const bellPeak = ctx.createBiquadFilter();
      bellPeak.type = 'peaking';
      bellPeak.frequency.setValueAtTime(isBus ? 680 : isBike ? 1950 : 1350, t0);
      bellPeak.Q.setValueAtTime(1.6, t0);
      bellPeak.gain.setValueAtTime(7.0, t0);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isBus ? 1750 : isBike ? 3400 : 2850, t0);
      lp.Q.setValueAtTime(0.85, t0);

      const gain = ctx.createGain();
      const peakAmp = isBus ? 0.3 : isBike ? 0.22 : 0.26;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(peakAmp, t0 + 0.012);
      gain.gain.setValueAtTime(peakAmp * 0.95, t0 + Math.max(0.025, dur - 0.045));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      shaper.connect(bellPeak);
      bellPeak.connect(lp);
      lp.connect(gain);
      gain.connect(this.mixBus);

      tones.forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const slightDetune = idx === 1 ? hz + 1.5 : hz;
        osc.frequency.setValueAtTime(clampFreq(slightDetune * 0.96), t0);
        osc.frequency.exponentialRampToValueAtTime(clampFreq(slightDetune), t0 + 0.015);

        const toneMix = ctx.createGain();
        toneMix.gain.value = idx === 0 ? 0.56 : 0.44;
        osc.connect(toneMix);
        toneMix.connect(shaper);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      });
    }
  }

  public playDogBark(loud = true): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const barks = loud ? 2 : 1;

    for (let i = 0; i < barks; i++) {
      const t0 = now + i * (0.17 + Math.random() * 0.04);
      const dur = 0.12 + Math.random() * 0.025;
      const baseHz = (175 + Math.random() * 34) * (i === 1 ? 1.06 : 1.0);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseHz, t0);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.48, t0 + 0.024);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.72, t0 + dur);

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.warmDriveCurve;

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(840, t0);
      formant.frequency.exponentialRampToValueAtTime(380, t0 + dur);
      formant.Q.setValueAtTime(2.0, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(loud ? 0.24 : 0.13, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(shaper);
      shaper.connect(formant);
      formant.connect(g);
      g.connect(this.mixBus);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);

      if (this.noiseBuffer) {
        const puff = ctx.createBufferSource();
        puff.buffer = this.noiseBuffer;
        const pFilter = ctx.createBiquadFilter();
        pFilter.type = 'bandpass';
        pFilter.frequency.setValueAtTime(640, t0);
        pFilter.Q.setValueAtTime(1.0, t0);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.001, t0);
        pg.gain.linearRampToValueAtTime(loud ? 0.11 : 0.055, t0 + 0.01);
        pg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.85);
        puff.connect(pFilter);
        pFilter.connect(pg);
        pg.connect(this.mixBus);
        puff.start(t0, Math.random() * 3, dur);
      }
    }
  }

  public playCatMeow(loud = true): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const dur = 0.35;
    const osc = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const formant = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(440, now + dur);

    vib.type = 'sine';
    vib.frequency.setValueAtTime(7.5, now);
    vibGain.gain.setValueAtTime(15, now);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1020, now);
    formant.frequency.exponentialRampToValueAtTime(1420, now + 0.11);
    formant.frequency.exponentialRampToValueAtTime(820, now + dur);
    formant.Q.setValueAtTime(1.3, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(loud ? 0.18 : 0.095, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(formant);
    formant.connect(g);
    g.connect(this.mixBus);
    osc.start(now);
    vib.start(now);
    osc.stop(now + dur + 0.02);
    vib.stop(now + dur + 0.02);
  }

  public playVehicleCrash(intensity = 0.5): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const amp = Math.max(0.25, Math.min(1, intensity));

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450 + amp * 900, now);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.32);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.36 * amp, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.mixBus);
      src.start(now, Math.random() * 2, 0.36);
    }

    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(135, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.17);
    tg.gain.setValueAtTime(0.28 * amp, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    thump.connect(tg);
    tg.connect(this.mixBus);
    thump.start(now);
    thump.stop(now + 0.21);
  }

  public playVehicleExplosion(distRatio = 0): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const prox = Math.max(0.2, 1 - Math.max(0, Math.min(1, distRatio)));
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1250, now);
      filter.frequency.exponentialRampToValueAtTime(95, now + 0.92);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.54 * prox, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.mixBus);
      src.start(now, 0.2, 0.98);
    }

    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(105, now);
    boom.frequency.exponentialRampToValueAtTime(32, now + 0.56);
    bg.gain.setValueAtTime(0.38 * prox, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    boom.connect(bg);
    bg.connect(this.mixBus);
    boom.start(now);
    boom.stop(now + 0.62);
  }

  public playFireIgnite(): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || !this.noiseBuffer || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(560, now);
    filter.frequency.exponentialRampToValueAtTime(1500, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.mixBus);
    src.start(now, 0.3, 0.3);
  }

  /**
   * Continuous distance-attenuated Police Cruiser PA Siren (Wail / Yelp / Nepal Hi-Lo).
   * Driven every frame from active pursuing or player-driven police cars.
   */
  public updatePoliceCarSiren(
    active: boolean,
    distMeters: number,
    mode: 'wail' | 'yelp' | 'hilo' = 'wail'
  ): void {
    const ctx = this.ctx;
    if (
      !ctx ||
      !this.sirenGain ||
      !this.sirenLp ||
      !this.sirenLfo ||
      !this.sirenOscA ||
      !this.sirenOscB ||
      !this.sirenOscC ||
      !this.sirenLfoGainA ||
      !this.sirenLfoGainB ||
      !this.sirenLfoGainC
    ) {
      return;
    }
    const now = ctx.currentTime;
    if (!active || this.sfxMuted || ctx.state !== 'running' || distMeters > 92) {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const prox = Math.max(0, Math.min(1, 1 - distMeters / 92));
    const targetGain = 0.016 + Math.pow(prox, 1.4) * 0.195;
    const airCutoff = 1050 + Math.pow(prox, 0.78) * 2350;

    this.sirenGain.gain.setTargetAtTime(clampGain(targetGain), now, 0.08);
    this.sirenLp.frequency.setTargetAtTime(clampFreq(airCutoff), now, 0.09);

    if (this.lastSirenMode !== mode) {
      this.sirenLfo.type = mode === 'hilo' ? 'square' : 'triangle';
      this.lastSirenMode = mode;
    }

    const lfoRate = mode === 'yelp' ? 2.65 : mode === 'hilo' ? 0.95 : 0.36;
    const centerA = mode === 'yelp' ? 1020 : mode === 'hilo' ? 800 : 960;
    const depthA = mode === 'yelp' ? 380 : mode === 'hilo' ? 140 : 340;

    this.sirenLfo.frequency.setTargetAtTime(lfoRate, now, 0.06);
    this.sirenOscA.frequency.setTargetAtTime(centerA, now, 0.06);
    this.sirenOscB.frequency.setTargetAtTime(centerA * 0.5, now, 0.06);
    this.sirenOscC.frequency.setTargetAtTime(centerA * 2.0, now, 0.06);
    this.sirenLfoGainA.gain.setTargetAtTime(depthA, now, 0.06);
    this.sirenLfoGainB.gain.setTargetAtTime(depthA * 0.5, now, 0.06);
    this.sirenLfoGainC.gain.setTargetAtTime(depthA * 2.0, now, 0.06);
  }

  /**
   * 1-shot realistic PA megaphone police siren burst for cruiser dispatch & alert cues.
   */
  public playPoliceSiren(): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const perfNow = performance.now();
    if (perfNow - this.lastSirenAt < 1850) return;
    this.lastSirenAt = perfNow;

    const now = ctx.currentTime;
    const dur = 1.45;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.warmDriveCurve;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(420, now);
    const hornPeak = ctx.createBiquadFilter();
    hornPeak.type = 'peaking';
    hornPeak.frequency.setValueAtTime(1280, now);
    hornPeak.Q.setValueAtTime(1.7, now);
    hornPeak.gain.setValueAtTime(8.0, now);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3000, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.05);
    g.gain.setValueAtTime(0.175, now + dur - 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    shaper.connect(hp);
    hp.connect(hornPeak);
    hornPeak.connect(lp);
    lp.connect(g);
    g.connect(this.mixBus);

    [
      { mult: 1.0, type: 'sawtooth' as OscillatorType, amp: 0.62 },
      { mult: 0.5, type: 'triangle' as OscillatorType, amp: 0.34 },
    ].forEach(({ mult, type, amp }) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(620 * mult, now);
      osc.frequency.linearRampToValueAtTime(1320 * mult, now + 0.42);
      osc.frequency.linearRampToValueAtTime(680 * mult, now + 0.78);
      osc.frequency.linearRampToValueAtTime(1360 * mult, now + 1.12);
      osc.frequency.linearRampToValueAtTime(700 * mult, now + dur);

      const og = ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(shaper);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
  }

  public playPunchHit(heavy = false): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(heavy ? 680 : 840, now);
      lp.frequency.exponentialRampToValueAtTime(150, now + 0.11);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(heavy ? 0.34 : 0.24, now + 0.005);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.14 : 0.1));
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.mixBus);
      src.start(now, Math.random() * 3, 0.15);
    }

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 145 : 175, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + (heavy ? 0.11 : 0.075));
    g.gain.setValueAtTime(heavy ? 0.28 : 0.19, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.12 : 0.085));
    osc.connect(g);
    g.connect(this.mixBus);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playCoinEarned(amount = 0): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800, now);
      bp.Q.setValueAtTime(1.4, now);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.075, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      snap.connect(bp);
      bp.connect(sg);
      sg.connect(this.mixBus);
      snap.start(now, 0.4, 0.055);
    }

    const coinClinks = amount >= 1000 ? [0, 0.07, 0.14] : [0, 0.075];
    coinClinks.forEach((offset, idx) => {
      const t0 = now + offset;
      const base = idx === 0 ? 2280 : idx === 1 ? 2960 : 3520;
      [base, base * 1.49].forEach((hz, pIdx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(clampFreq(hz), t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(pIdx === 0 ? 0.115 : 0.055, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        osc.connect(g);
        g.connect(this.mixBus!);
        osc.start(t0);
        osc.stop(t0 + 0.22);
      });
    });
  }

  public playHijackStart(): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(760, now);
      bp.Q.setValueAtTime(1.8, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.2, now + 0.005);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.mixBus);
      src.start(now, Math.random() * 2, 0.075);
    }

    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(135, now + 0.02);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.095);
    tg.gain.setValueAtTime(0.18, now + 0.02);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    thud.connect(tg);
    tg.connect(this.mixBus);
    thud.start(now + 0.02);
    thud.stop(now + 0.12);
  }

  public playGunshot(distanceNorm = 0): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const atten = Math.max(0.18, 1 - Math.max(0, Math.min(1, distanceNorm)) * 0.78);

    // Sharp supersonic crack + powder pop
    if (this.noiseBuffer) {
      const crack = ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, now);
      bp.frequency.exponentialRampToValueAtTime(240, now + 0.16);
      bp.Q.setValueAtTime(0.85, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.55 * atten, now + 0.003);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      crack.connect(bp);
      bp.connect(ng);
      ng.connect(this.mixBus);
      crack.start(now, Math.random() * 2.5, 0.22);
    }

    // Punchy low barrel thump
    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(195, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    tg.gain.setValueAtTime(0.42 * atten, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    thump.connect(tg);
    tg.connect(this.mixBus);
    thump.start(now);
    thump.stop(now + 0.11);
  }

  public playKhukuriSlash(hit = false): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1200, now);
      bp.frequency.exponentialRampToValueAtTime(3400, now + 0.08);
      bp.Q.setValueAtTime(2.6, now);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(hit ? 0.34 : 0.22, now + 0.012);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      whoosh.connect(bp);
      bp.connect(wg);
      wg.connect(this.mixBus);
      whoosh.start(now, Math.random() * 2, 0.15);
    }

    if (hit) {
      const shing = ctx.createOscillator();
      const sg = ctx.createGain();
      shing.type = 'sine';
      shing.frequency.setValueAtTime(2650, now);
      shing.frequency.exponentialRampToValueAtTime(1450, now + 0.11);
      sg.gain.setValueAtTime(0.14, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      shing.connect(sg);
      sg.connect(this.mixBus);
      shing.start(now);
      shing.stop(now + 0.13);
    }
  }

  public playToolSwingHit(hit = false): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    this.playPunchHit(hit);
    if (hit) {
      // Heavy steel wrench metallic ring
      [520, 1085].forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, now);
        osc.frequency.exponentialRampToValueAtTime(hz * 0.88, now + 0.18);
        g.gain.setValueAtTime(idx === 0 ? 0.2 : 0.1, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        osc.connect(g);
        g.connect(this.mixBus!);
        osc.start(now);
        osc.stop(now + 0.22);
      });
    }
  }

  public playWeaponPickup(): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    [587.33, 880, 1174.66].forEach((hz, idx) => {
      const t0 = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      osc.connect(g);
      g.connect(this.mixBus!);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    });
  }

  public playEmptyClick(): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(g);
    g.connect(this.mixBus);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playCinematicBulletWhoosh(): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Deep sub-bass slow-motion time-dilation drop
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(108, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.68);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.46, now + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
    sub.connect(sg);
    sg.connect(this.mixBus);
    sub.start(now);
    sub.stop(now + 0.8);

    // Filtered aerodynamic bullet flyby whistle
    if (this.noiseBuffer) {
      const air = ctx.createBufferSource();
      air.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, now);
      bp.frequency.exponentialRampToValueAtTime(280, now + 0.72);
      bp.Q.setValueAtTime(3.2, now);
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(0.001, now);
      ag.gain.linearRampToValueAtTime(0.24, now + 0.08);
      ag.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
      air.connect(bp);
      bp.connect(ag);
      ag.connect(this.mixBus);
      air.start(now, Math.random() * 2.0, 0.8);
    }
  }

  public playHeadshotImpact(): void {
    const ctx = this.ensureContext(this.audioUnlocked);
    if (!ctx || !this.mixBus || this.sfxMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Crisp impact snap + crunch
    if (this.noiseBuffer) {
      const crunch = ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100, now);
      bp.frequency.exponentialRampToValueAtTime(360, now + 0.14);
      bp.Q.setValueAtTime(1.1, now);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(0.48, now + 0.004);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      crunch.connect(bp);
      bp.connect(cg);
      cg.connect(this.mixBus);
      crunch.start(now, Math.random() * 2.5, 0.19);
    }

    // Heavy bass impact punch
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(148, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    tg.gain.setValueAtTime(0.42, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    thud.connect(tg);
    tg.connect(this.mixBus);
    thud.start(now);
    thud.stop(now + 0.28);
  }

  public playLevelUp(): void {
    this.playCoinEarned(1500);
  }

  public playDishReady(): void {
    this.playCoinEarned(200);
  }
}

export const nepaliAudio = new GameSoundEngine();
