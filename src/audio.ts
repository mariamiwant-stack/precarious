import type { Settings } from './settings';

const TRACKS = [
  '/audio/music/01_prihozhaya_polka.wav',
  '/audio/music/02_kuhnya_serviz_funk.wav',
  '/audio/music/03_kladovka_hlam_disco.wav',
  '/audio/music/04_lestnica_marsh_paniki.wav',
  '/audio/music/05_gazel_dachny_reyv.wav',
];

const VOICES: Record<string, { file: string; text: string }> = {
  grab: { file: '/audio/grandma/grab.mp3', text: 'Аккуратнее берите!' },
  release: { file: '/audio/grandma/release.mp3', text: 'А ну не бросать меня!' },
  warning_01: { file: '/audio/grandma/warning_01.mp3', text: 'Ой-ой-ой!' },
  warning_02: { file: '/audio/grandma/warning_02.mp3', text: 'Тише, каскадёры!' },
  warning_03: { file: '/audio/grandma/warning_03.mp3', text: 'Я сейчас слезу!' },
  warning_04: { file: '/audio/grandma/warning_04.mp3', text: 'Куда наклонили?!' },
  cat: { file: '/audio/grandma/cat.mp3', text: 'Уберите кота!' },
  pot: { file: '/audio/grandma/pot.mp3', text: 'Это был мой любимый цветок!' },
  perfect: { file: '/audio/grandma/perfect.mp3', text: 'Вот можете же, когда хотите.' },
  fall_01: { file: '/audio/grandma/fall_01.mp3', text: 'ЛОВИТЕ МЕНЯ!' },
  fall_02: { file: '/audio/grandma/fall_02.mp3', text: 'Я ВАМ НЕ КЕГЛЯ!' },
  level_win: { file: '/audio/grandma/level_win.mp3', text: 'Ну, жить будете.' },
};

export class AudioMixer {
  private settings: Settings;
  private music?: HTMLAudioElement;
  private voice?: HTMLAudioElement;
  private muted = false;
  private currentTrack = -1;
  private missing = new Set<string>();
  private subtitle: (text: string) => void;

  constructor(settings: Settings, subtitle: (text: string) => void) {
    this.settings = settings;
    this.subtitle = subtitle;
  }

  updateSettings(settings: Settings): void {
    this.settings = settings;
    if (this.music) this.music.volume = this.muted ? 0 : settings.musicVolume;
    if (this.voice) {
      this.voice.volume = this.muted ? 0 : settings.voiceVolume;
      this.voice.playbackRate = settings.voiceSpeed;
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.updateSettings(this.settings);
    return this.muted;
  }

  playMusic(situation = 0): void {
    const selected = this.settings.track === 'auto' ? situation : Number(this.settings.track);
    const index = Number.isFinite(selected) ? Math.max(0, Math.min(4, selected)) : 0;
    if (this.music && this.currentTrack === index) {
      void this.music.play();
      return;
    }
    this.music?.pause();
    this.currentTrack = index;
    this.music = new Audio(TRACKS[index]);
    this.music.loop = true;
    this.music.volume = this.muted ? 0 : this.settings.musicVolume;
    void this.music.play().catch(() => undefined);
  }

  stopMusic(): void { this.music?.pause(); }

  setDanger(amount: number): void {
    if (!this.music) return;
    this.music.playbackRate += ((1 + amount * 0.14) - this.music.playbackRate) * 0.08;
    const duck = this.voice && !this.voice.paused ? 0.38 : 1;
    this.music.volume += ((this.muted ? 0 : this.settings.musicVolume * (1 + amount * 0.18) * duck) - this.music.volume) * 0.08;
  }

  say(id: string): void {
    const voice = VOICES[id];
    if (!voice) return;
    if (this.settings.subtitles) this.subtitle(voice.text);
    if (this.missing.has(id)) {
      this.blip(340, 610, 0.14);
      return;
    }
    this.voice?.pause();
    const audio = new Audio(voice.file);
    audio.volume = this.muted ? 0 : this.settings.voiceVolume;
    audio.playbackRate = this.settings.voiceSpeed;
    audio.onerror = () => { this.missing.add(id); this.blip(340, 610, 0.14); };
    this.voice = audio;
    void audio.play().catch(() => undefined);
  }

  blip(from: number, to: number, duration = 0.1): void {
    if (this.muted) return;
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(from, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(to, context.currentTime + duration);
    gain.gain.setValueAtTime(0.04, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(); oscillator.stop(context.currentTime + duration);
    oscillator.onended = () => void context.close();
  }
}
