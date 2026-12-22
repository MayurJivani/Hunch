// Join by sound (Knock) and by QR. Ported from Chorusify; see vendor/knock/README.md.
import { broadcast, listen } from './vendor/knock/index.js';

// 18kHz up, above most hearing. Firefox resamples the mic to 32kHz and cannot hear it.
const CONFIG = { baseHz: 18000, spacingHz: 125, syncHz: 19125, symbolMs: 30, syncSymbols: 3 };
const VOLUME = 0.2;
export const CODE = /^[A-Z]{4}$/;

/** A room code from a scanned QR: this game's own ?room= link or a bare code. Anything else is null. */
export function parseRoomCode(raw: string, origin = location.origin): string | null {
  const text = raw.trim();
  if (CODE.test(text.toUpperCase())) return text.toUpperCase();
  try {
    const url = new URL(text);
    const code = url.searchParams.get('room')?.toUpperCase() ?? '';
    return url.origin === origin && CODE.test(code) ? code : null;
  } catch {
    return null;
  }
}

/** Must run inside a user gesture, or the browser will not start the AudioContext. */
export async function announceRoom(code: string) {
  return broadcast(code.toUpperCase(), { ...CONFIG, volume: VOLUME });
}

export async function listenForRoom(onCode: (code: string) => void) {
  return listen((bytes) => {
    // Anyone with a speaker can transmit and the CRC is no signature: shape-check before joining.
    const text = new TextDecoder().decode(bytes).trim().toUpperCase();
    if (CODE.test(text)) onCode(text);
  }, CONFIG);
}
