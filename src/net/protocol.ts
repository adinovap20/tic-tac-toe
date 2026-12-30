import type { Board, Scores, SymbolMark } from '../game/engine.ts';

export type NetMessage =
  | { type: 'move'; index: number }
  | {
      type: 'state';
      board: Board;
      nextTurn: SymbolMark;
      hostSymbol: SymbolMark;
      scores: Scores;
    }
  | { type: 'rematch_request' }
  | { type: 'rematch_accept' }
  | { type: 'leave' };

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'ttt-game-';

export function generateRoomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function roomCodeToPeerId(code: string): string {
  return `${PEER_PREFIX}${normalizeRoomCode(code)}`;
}

export function buildInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', normalizeRoomCode(roomCode));
  return url.toString();
}

export function readRoomCodeFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  if (!raw) return null;
  const code = normalizeRoomCode(raw);
  return code.length >= 4 ? code : null;
}

export function clearRoomCodeFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('room')) return;
  url.searchParams.delete('room');
  window.history.replaceState({}, '', url.toString());
}
