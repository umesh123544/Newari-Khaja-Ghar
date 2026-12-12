export interface NepaliSubtitleEvent {
  id: number;
  speaker: string;
  nepali: string;
  roman: string;
}

type SubtitleListener = (event: NepaliSubtitleEvent) => void;
type VoiceErrorListener = (error: string | null) => void;

class SilentAudioStub {
  public unlock(): void {}

  public setMuted(_sfx: boolean, _voice: boolean, _music?: boolean): void {}

  public subscribeSubtitles(_fn: SubtitleListener): () => void {
    return () => {};
  }

  public subscribeVoiceError(_fn: VoiceErrorListener): () => void {
    return () => {};
  }

  public startFolkMusic(): void {}

  public stopFolkMusic(): void {}

  public setRainAmbiance(_active: boolean): void {}

  public setOutdoorSkyBirds(_active: boolean, _aircraftAltitude = 0): void {}

  public updateRiverAmbience(_distanceMeters: number, _active = true): void {}

  public setPoliceChopperAudio(_active: boolean, _distRatio = 0): void {}

  public updateVehicleEngine(
    _kind: string | null,
    _speedRatio: number,
    _braking: boolean,
    _active: boolean,
    _altitude = 0
  ): void {}

  public speakNepali(
    _speaker: string,
    _nepali: string,
    _roman: string,
    _opts?: { priority?: boolean; voiceName?: string }
  ): void {}

  public playUiClick(_kind?: 'play' | 'setting' | 'default'): void {}

  public playDogBark(_loud = true): void {}

  public playCatMeow(_loud = true): void {}

  public playVehicleHorn(_kind?: string): void {}

  public playVehicleCrash(_intensity = 0.5): void {}

  public playVehicleExplosion(_distRatio = 0): void {}

  public playFireIgnite(): void {}

  public playPoliceSiren(): void {}

  public playPunchHit(_heavy = false): void {}

  public playCoinEarned(_amount = 0): void {}

  public playHijackStart(): void {}

  public playLevelUp(): void {}

  public playDishReady(): void {}
}

export const nepaliAudio = new SilentAudioStub();
