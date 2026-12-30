import Peer, { type DataConnection } from 'peerjs';
import { type NetMessage, normalizeRoomCode, roomCodeToPeerId } from './protocol.ts';

export type PeerRole = 'host' | 'guest';

export interface PeerClientCallbacks {
  onOpen?: (roomCode: string) => void;
  onConnected?: () => void;
  onMessage?: (message: NetMessage) => void;
  onDisconnected?: (reason: string) => void;
  onError?: (message: string) => void;
}

const CONNECT_TIMEOUT_MS = 15_000;

export class PeerClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private callbacks: PeerClientCallbacks;
  private connectTimer: number | null = null;
  private closedByUser = false;

  public role: PeerRole | null = null;
  public roomCode = '';

  constructor(callbacks: PeerClientCallbacks) {
    this.callbacks = callbacks;
  }

  public host(roomCode: string): void {
    this.destroy();
    this.closedByUser = false;
    this.role = 'host';
    this.roomCode = normalizeRoomCode(roomCode);

    const peerId = roomCodeToPeerId(this.roomCode);
    const peer = new Peer(peerId);
    this.peer = peer;

    peer.on('open', () => {
      this.callbacks.onOpen?.(this.roomCode);
    });

    peer.on('connection', (incoming) => {
      // Only allow a single opponent in the room.
      if (this.conn && this.conn.open) {
        incoming.close();
        return;
      }
      this.attachConnection(incoming);
    });

    peer.on('error', (err) => {
      const msg = this.formatError(err);
      this.callbacks.onError?.(msg);
    });

    peer.on('disconnected', () => {
      if (!this.closedByUser && !this.conn?.open) {
        this.callbacks.onDisconnected?.('Lost connection to the signaling server.');
      }
    });
  }

  public join(roomCode: string): void {
    this.destroy();
    this.closedByUser = false;
    this.role = 'guest';
    this.roomCode = normalizeRoomCode(roomCode);

    const targetPeerId = roomCodeToPeerId(this.roomCode);
    const peer = new Peer();
    this.peer = peer;

    this.connectTimer = window.setTimeout(() => {
      if (!this.conn?.open) {
        this.callbacks.onError?.(
          'Connection timed out. Check the room code or network firewall and try again.',
        );
        this.destroy();
      }
    }, CONNECT_TIMEOUT_MS);

    peer.on('open', () => {
      this.callbacks.onOpen?.(this.roomCode);
      const conn = peer.connect(targetPeerId, { reliable: true });
      this.attachConnection(conn);
    });

    peer.on('error', (err) => {
      this.clearConnectTimer();
      const msg = this.formatError(err);
      this.callbacks.onError?.(msg);
    });
  }

  public send(message: NetMessage): boolean {
    if (!this.conn || !this.conn.open) {
      return false;
    }
    this.conn.send(message);
    return true;
  }

  public leave(): void {
    if (this.conn?.open) {
      try {
        this.conn.send({ type: 'leave' } satisfies NetMessage);
      } catch {
        // Ignore send errors while tearing down.
      }
    }
    this.destroy();
  }

  public destroy(): void {
    this.closedByUser = true;
    this.clearConnectTimer();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // Ignore close errors.
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore destroy errors.
      }
      this.peer = null;
    }
    this.role = null;
  }

  private attachConnection(conn: DataConnection): void {
    this.conn = conn;

    conn.on('open', () => {
      this.clearConnectTimer();
      this.callbacks.onConnected?.();
    });

    conn.on('data', (data) => {
      if (isNetMessage(data)) {
        this.callbacks.onMessage?.(data);
      }
    });

    conn.on('close', () => {
      this.clearConnectTimer();
      if (!this.closedByUser) {
        this.callbacks.onDisconnected?.('Your friend left the game.');
      }
    });

    conn.on('error', () => {
      this.clearConnectTimer();
      if (!this.closedByUser) {
        this.callbacks.onError?.('A connection error occurred.');
      }
    });
  }

  private clearConnectTimer(): void {
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
  }

  private formatError(err: { type?: string; message?: string }): string {
    switch (err.type) {
      case 'peer-unavailable':
        return 'Room not found. Double-check the code or ask your friend to re-host.';
      case 'unavailable-id':
        return 'That room code is already in use. Please try hosting again.';
      case 'network':
        return 'Network error while reaching the signaling server.';
      case 'server-error':
        return 'The signaling server is temporarily unavailable. Try again in a moment.';
      case 'browser-incompatible':
        return 'Your browser does not support WebRTC peer-to-peer connections.';
      default:
        return err.message || 'Unable to establish peer-to-peer connection.';
    }
  }
}

function isNetMessage(data: unknown): data is NetMessage {
  if (typeof data !== 'object' || data === null || !('type' in data)) {
    return false;
  }
  const type = (data as { type: unknown }).type;
  return (
    type === 'move' ||
    type === 'state' ||
    type === 'rematch_request' ||
    type === 'rematch_accept' ||
    type === 'leave'
  );
}
