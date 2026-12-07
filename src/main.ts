import './style.css';
import type { Game as GameType, HudData, ResultData } from './game';
import { AudioMixer } from './audio';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from './settings';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
let settings: Settings = loadSettings();
let selectedLevel = clampLevel(Number(localStorage.getItem('nesi.production.level') ?? 0));
let lastSolo = false;
let subtitleTimer = 0;
function clampLevel(value: number): number { return Math.max(0, Math.min(4, Math.round(Number.isFinite(value) ? value : 0))); }

function subtitle(text: string): void {
  const element = $('subtitle');
  element.textContent = text; element.classList.add('on');
  window.clearTimeout(subtitleTimer);
  subtitleTimer = window.setTimeout(() => element.classList.remove('on'), Math.max(1400, text.length * 90));
}

const audio = new AudioMixer(settings, subtitle);
const { Game } = await import('./game');
window.addEventListener('error', event => { (window as unknown as { __NESI_ERRORS?: string[] }).__NESI_ERRORS ??= []; (window as unknown as { __NESI_ERRORS: string[] }).__NESI_ERRORS.push(`${event.message}\n${event.error?.stack ?? ''}`); console.error(event.error ?? event.message); });
const game = new Game($('viewport'), settings, audio, {
  feed(text) {
    const element = document.createElement('div'); element.className = 'feed-item'; element.textContent = text;
    $('event-feed').prepend(element); window.setTimeout(() => element.remove(), 3100);
  },
  subtitle,
  flash() { const element = $('damage-flash'); element.classList.remove('on'); void element.offsetWidth; element.classList.add('on'); },
  slowmo(active) { $('slowmo').classList.toggle('on', active); },
  hud(data: HudData) {
    $('nerves-value').textContent = `${Math.round(data.nerves)}%`;
    ($('nerves-fill') as HTMLElement).style.width = `${data.nerves}%`;
    $('damage-value').textContent = `${Math.round(data.damage).toLocaleString('ru-RU')} ₽`;
    $('combo-value').textContent = `×${data.combo}`;
    $('timer').textContent = data.timer.toFixed(1); $('fps').textContent = String(data.fps);
    $('director-status').textContent = data.director;
    $('level-number').textContent = String(data.levelNumber).padStart(2, '0');
    $('level-name').textContent = data.levelName;
  },
  finish(data: ResultData) { showResult(data); },
});

function showGame(solo: boolean): void {
  lastSolo = solo;
  $('menu').classList.add('hidden'); $('result').classList.add('hidden'); $('hud').classList.remove('hidden'); $('chaos').classList.remove('hidden');
  game.start(solo, selectedLevel);
}
function showMenu(): void {
  game.stop(); $('menu').classList.remove('hidden'); $('result').classList.add('hidden'); $('hud').classList.add('hidden'); $('chaos').classList.add('hidden');
}
function showResult(data: ResultData): void {
  $('hud').classList.add('hidden'); $('chaos').classList.add('hidden'); $('result').classList.remove('hidden');
  $('grade').textContent = data.grade; $('result-time').textContent = data.time.toFixed(1); $('result-damage').textContent = `${Math.round(data.damage).toLocaleString('ru-RU')} ₽`;
  $('result-nerves').textContent = `${Math.round(data.nerves)}%`;
  const list = $('damage-list'); list.innerHTML = '';
  if (!data.items.length) list.innerHTML = '<div><span>Квартира каким-то образом выжила</span><b>0 ₽</b></div>';
  for (const item of data.items) { const row = document.createElement('div'); row.innerHTML = `<span>${item.name}</span><b>${Math.round(item.cost).toLocaleString('ru-RU')} ₽</b>`; list.appendChild(row); }
}

function updateSettingsUi(): void {
  ($('music-volume') as HTMLInputElement).value = String(settings.musicVolume * 100);
  ($('voice-volume') as HTMLInputElement).value = String(settings.voiceVolume * 100);
  ($('voice-speed') as HTMLInputElement).value = String(settings.voiceSpeed * 100);
  ($('camera-shake') as HTMLInputElement).value = String(settings.cameraShake * 100);
  ($('subtitles') as HTMLInputElement).checked = settings.subtitles;
  ($('quality') as HTMLInputElement).checked = settings.highQuality;
  ($('track') as HTMLSelectElement).value = settings.track;
  ($('level') as HTMLSelectElement).value = String(selectedLevel);
  $('music-out').textContent = `${Math.round(settings.musicVolume * 100)}%`;
  $('voice-out').textContent = `${Math.round(settings.voiceVolume * 100)}%`;
  $('speed-out').textContent = `${settings.voiceSpeed.toFixed(2)}×`;
  $('camera-out').textContent = `${Math.round(settings.cameraShake * 100)}%`;
}
function commitSettings(): void { saveSettings(settings); audio.updateSettings(settings); game.updateSettings(settings); updateSettingsUi(); }
function bindRange(id: string, key: keyof Settings, divisor: number): void {
  $(id).addEventListener('input', (event) => { settings = { ...settings, [key]: Number((event.target as HTMLInputElement).value) / divisor }; commitSettings(); });
}

$('play-coop').onclick = () => showGame(false); $('play-solo').onclick = () => showGame(true);
$('again').onclick = () => showGame(lastSolo); $('back-menu').onclick = showMenu;
$('open-settings').onclick = () => $('settings').classList.remove('hidden'); $('close-settings').onclick = () => $('settings').classList.add('hidden');
$('reset-settings').onclick = () => { settings = { ...DEFAULT_SETTINGS }; commitSettings(); };
$('settings').addEventListener('click', event => { if (event.target === $('settings')) $('settings').classList.add('hidden'); });
$('track').addEventListener('change', event => { settings = { ...settings, track: (event.target as HTMLSelectElement).value }; commitSettings(); });
$('level').addEventListener('change', event => { selectedLevel = clampLevel(Number((event.target as HTMLSelectElement).value)); localStorage.setItem('nesi.production.level', String(selectedLevel)); });
bindRange('music-volume', 'musicVolume', 100); bindRange('voice-volume', 'voiceVolume', 100); bindRange('voice-speed', 'voiceSpeed', 100); bindRange('camera-shake', 'cameraShake', 100);
$('subtitles').addEventListener('change', event => { settings = { ...settings, subtitles: (event.target as HTMLInputElement).checked }; commitSettings(); });
$('quality').addEventListener('change', event => { settings = { ...settings, highQuality: (event.target as HTMLInputElement).checked }; commitSettings(); });

window.addEventListener('keydown', event => {
  if (event.code === 'KeyR' && game.isRunning()) game.restart();
  if (event.code === 'KeyP') game.playReplay();
  if (event.code === 'KeyO') $('settings').classList.toggle('hidden');
  if (event.code === 'KeyM') audio.toggleMute();
  if (event.code === 'Escape') $('settings').classList.contains('hidden') ? showMenu() : $('settings').classList.add('hidden');
});

updateSettingsUi();
await game.init();
(window as unknown as { __NESI_GAME?: GameType }).__NESI_GAME = game;
let previous = performance.now();
function loop(now: number): void { const dt = (now - previous) / 1000; previous = now; game.frame(dt); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
