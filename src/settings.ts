export type Settings = {
  musicVolume: number;
  voiceVolume: number;
  voiceSpeed: number;
  cameraShake: number;
  subtitles: boolean;
  highQuality: boolean;
  track: string;
};

export const DEFAULT_SETTINGS: Settings = {
  musicVolume: 0.34,
  voiceVolume: 0.92,
  voiceSpeed: 1,
  cameraShake: 0.72,
  subtitles: true,
  highQuality: true,
  track: 'auto',
};

const KEY = 'nesi.production.settings.v1';

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
