import type { AlarmRingtone } from '../types';

export const RINGTONE_LIST: AlarmRingtone[] = [
  'classic_bell',
  'digital_alarm',
  'kitchen_timer',
  'soft_reminder',
  'emergency_alert',
  'double_beep',
  'morning_bell',
  'notification_tone',
];

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainValue = 0.16
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + startOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.03);
}

export function playAlarmRingtone(ringtone: AlarmRingtone): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (ringtone) {
    case 'classic_bell':
      for (let i = 0; i < 6; i++) {
        playTone(ctx, i % 2 === 0 ? 1480 : 1244, i * 0.09, 0.14, 'triangle', 0.18);
      }
      break;
    case 'digital_alarm':
      for (let i = 0; i < 4; i++) {
        playTone(ctx, 2000, i * 0.18, 0.08, 'square', 0.08);
        playTone(ctx, 2000, i * 0.18 + 0.09, 0.06, 'square', 0.08);
      }
      break;
    case 'kitchen_timer':
      playTone(ctx, 1865, 0, 0.55, 'sine', 0.22);
      playTone(ctx, 2794, 0, 0.35, 'triangle', 0.08);
      playTone(ctx, 1865, 0.6, 0.65, 'sine', 0.2);
      break;
    case 'soft_reminder':
      playTone(ctx, 523.25, 0, 0.4, 'sine', 0.12);
      playTone(ctx, 659.25, 0.25, 0.45, 'sine', 0.12);
      playTone(ctx, 783.99, 0.5, 0.6, 'sine', 0.12);
      break;
    case 'emergency_alert':
      for (let i = 0; i < 3; i++) {
        playTone(ctx, 960, i * 0.36, 0.18, 'sawtooth', 0.1);
        playTone(ctx, 720, i * 0.36 + 0.18, 0.18, 'sawtooth', 0.1);
      }
      break;
    case 'double_beep':
      playTone(ctx, 1100, 0, 0.12, 'sine', 0.18);
      playTone(ctx, 1100, 0.18, 0.12, 'sine', 0.18);
      playTone(ctx, 1320, 0.5, 0.12, 'sine', 0.18);
      playTone(ctx, 1320, 0.68, 0.12, 'sine', 0.18);
      break;
    case 'morning_bell':
      playTone(ctx, 440, 0, 0.35, 'triangle', 0.14);
      playTone(ctx, 554.37, 0.22, 0.35, 'triangle', 0.14);
      playTone(ctx, 659.25, 0.44, 0.45, 'triangle', 0.15);
      playTone(ctx, 880, 0.72, 0.7, 'sine', 0.14);
      break;
    case 'notification_tone':
    default:
      playTone(ctx, 880, 0, 0.16, 'sine', 0.16);
      playTone(ctx, 1318.5, 0.14, 0.32, 'sine', 0.14);
      break;
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return await Notification.requestPermission();
}

export function showBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, icon: '/icon.svg', tag: `km-${Date.now()}` });
  } catch {
    // Some mobile contexts require ServiceWorkerRegistration.showNotification
  }
}
