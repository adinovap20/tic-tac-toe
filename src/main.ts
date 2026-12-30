import { type Difficulty, getComputerMove } from './game/ai.ts';
import {
  type SymbolMark,
  checkWinner,
  createEmptyBoard,
  createEmptyScores,
  isDraw,
  isValidMove,
  makeMove,
  otherMark,
} from './game/engine.ts';
import { PeerClient } from './net/peerClient.ts';
import {
  type NetMessage,
  buildInviteUrl,
  clearRoomCodeFromUrl,
  generateRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from './net/protocol.ts';
import './styles.css';
import { type AppState, type GameMode, renderApp } from './ui/render.ts';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Missing #app root element');
}

const initialRoom = readRoomCodeFromUrl();

const state: AppState = {
  mode: initialRoom ? 'online' : 'computer',
  board: createEmptyBoard(),
  nextTurn: 'X',
  scores: createEmptyScores(),

  difficulty: 'hard',
  humanSymbol: 'X',
  aiThinking: false,

  onlinePhase: 'idle',
  onlineRole: null,
  roomCode: '',
  joinInput: initialRoom ?? '',
  hostSymbol: 'X',
  rematchState: 'none',
  copiedLink: false,

  errorMessage: null,
};

let aiTimer: number | null = null;
let copyTimer: number | null = null;

function clearAiTimer(): void {
  if (aiTimer !== null) {
    window.clearTimeout(aiTimer);
    aiTimer = null;
  }
}

function render(): void {
  renderApp(root!, state, {
    onSelectMode,
    onSelectDifficulty,
    onSelectHumanSymbol,
    onCellClick,
    onNewRound,
    onResetScores,
    onHostGame,
    onJoinInputChange,
    onJoinGame,
    onCopyInvite,
    onLeaveOnline,
    onRequestRematch,
    onAcceptRematch,
  });
}

const peer = new PeerClient({
  onOpen(code) {
    state.roomCode = code;
    render();
  },
  onConnected() {
    state.errorMessage = null;
    state.onlinePhase = 'playing';
    state.board = createEmptyBoard();
    state.nextTurn = 'X';
    state.scores = createEmptyScores();
    state.hostSymbol = 'X';
    state.rematchState = 'none';
    if (peer.role === 'host') {
      broadcastState();
    }
    render();
  },
  onMessage(message) {
    handleNetMessage(message);
  },
  onDisconnected(reason) {
    state.onlinePhase = 'idle';
    state.onlineRole = null;
    state.rematchState = 'none';
    state.errorMessage = reason;
    peer.destroy();
    render();
  },
  onError(message) {
    state.errorMessage = message;
    if (state.onlinePhase === 'hosting' || state.onlinePhase === 'joining') {
      state.onlinePhase = 'idle';
      state.onlineRole = null;
      peer.destroy();
    }
    render();
  },
});

function broadcastState(): void {
  peer.send({
    type: 'state',
    board: state.board,
    nextTurn: state.nextTurn,
    hostSymbol: state.hostSymbol,
    scores: state.scores,
  });
}

function applyMoveOnHost(index: number, actor: SymbolMark): void {
  if (state.nextTurn !== actor) return;
  if (!isValidMove(state.board, index)) return;
  if (checkWinner(state.board) || isDraw(state.board)) return;

  state.board = makeMove(state.board, index, actor);
  const win = checkWinner(state.board);
  if (win) {
    state.scores = { ...state.scores, [win.winner]: state.scores[win.winner] + 1 };
  } else if (isDraw(state.board)) {
    state.scores = { ...state.scores, draws: state.scores.draws + 1 };
  } else {
    state.nextTurn = otherMark(actor);
  }

  broadcastState();
  render();
}

function startOnlineRematchAsHost(): void {
  state.hostSymbol = otherMark(state.hostSymbol);
  state.board = createEmptyBoard();
  state.nextTurn = 'X';
  state.rematchState = 'none';
  broadcastState();
  render();
}

function handleNetMessage(message: NetMessage): void {
  if (message.type === 'move' && peer.role === 'host') {
    const guestSymbol = otherMark(state.hostSymbol);
    applyMoveOnHost(message.index, guestSymbol);
    return;
  }

  if (message.type === 'state' && peer.role === 'guest') {
    state.board = message.board.slice();
    state.nextTurn = message.nextTurn;
    state.hostSymbol = message.hostSymbol;
    state.scores = { ...message.scores };
    if (!checkWinner(state.board) && !isDraw(state.board)) {
      state.rematchState = 'none';
    }
    render();
    return;
  }

  if (message.type === 'rematch_request') {
    if (state.rematchState === 'sent') {
      if (peer.role === 'host') {
        startOnlineRematchAsHost();
      } else {
        peer.send({ type: 'rematch_accept' });
        state.rematchState = 'none';
      }
    } else {
      state.rematchState = 'received';
    }
    render();
    return;
  }

  if (message.type === 'rematch_accept') {
    if (peer.role === 'host') {
      startOnlineRematchAsHost();
    } else {
      state.rematchState = 'none';
      render();
    }
    return;
  }

  if (message.type === 'leave') {
    state.onlinePhase = 'idle';
    state.onlineRole = null;
    state.rematchState = 'none';
    state.errorMessage = 'Your friend left the room.';
    peer.destroy();
    render();
  }
}

function scheduleAiMoveIfNeeded(): void {
  clearAiTimer();
  if (state.mode !== 'computer') return;
  if (checkWinner(state.board) || isDraw(state.board)) return;
  const aiMark = otherMark(state.humanSymbol);
  if (state.nextTurn !== aiMark) return;

  state.aiThinking = true;
  render();

  aiTimer = window.setTimeout(() => {
    aiTimer = null;
    if (state.mode !== 'computer' || state.nextTurn !== aiMark) {
      state.aiThinking = false;
      return;
    }
    const move = getComputerMove(state.board, aiMark, state.difficulty);
    state.board = makeMove(state.board, move, aiMark);
    state.aiThinking = false;
    updateScoreAndTurn();
    render();
  }, 260);
}

function updateScoreAndTurn(): void {
  const win = checkWinner(state.board);
  if (win) {
    state.scores = { ...state.scores, [win.winner]: state.scores[win.winner] + 1 };
    return;
  }
  if (isDraw(state.board)) {
    state.scores = { ...state.scores, draws: state.scores.draws + 1 };
    return;
  }
  state.nextTurn = otherMark(state.nextTurn);
}

function resetRound(): void {
  clearAiTimer();
  state.aiThinking = false;
  state.board = createEmptyBoard();
  state.nextTurn = 'X';
  state.errorMessage = null;
  render();
  scheduleAiMoveIfNeeded();
}

function onSelectMode(mode: GameMode): void {
  if (mode === state.mode) return;
  clearAiTimer();
  if (state.mode === 'online') {
    peer.leave();
    clearRoomCodeFromUrl();
  }
  state.mode = mode;
  state.onlinePhase = 'idle';
  state.onlineRole = null;
  state.rematchState = 'none';
  state.errorMessage = null;
  state.board = createEmptyBoard();
  state.nextTurn = 'X';
  state.scores = createEmptyScores();
  state.aiThinking = false;
  render();
  scheduleAiMoveIfNeeded();
}

function onSelectDifficulty(difficulty: Difficulty): void {
  if (state.difficulty === difficulty) return;
  state.difficulty = difficulty;
  resetRound();
}

function onSelectHumanSymbol(symbol: SymbolMark): void {
  if (state.humanSymbol === symbol) return;
  state.humanSymbol = symbol;
  state.scores = createEmptyScores();
  resetRound();
}

function onCellClick(index: number): void {
  if (!isValidMove(state.board, index)) return;
  if (checkWinner(state.board) || isDraw(state.board)) return;

  if (state.mode === 'online') {
    if (state.onlinePhase !== 'playing') return;
    if (peer.role === 'host') {
      applyMoveOnHost(index, state.hostSymbol);
    } else if (peer.role === 'guest') {
      const guestSymbol = otherMark(state.hostSymbol);
      if (state.nextTurn === guestSymbol) {
        peer.send({ type: 'move', index });
      }
    }
    return;
  }

  if (state.mode === 'computer' && (state.aiThinking || state.nextTurn !== state.humanSymbol)) {
    return;
  }

  state.board = makeMove(state.board, index, state.nextTurn);
  updateScoreAndTurn();
  render();
  scheduleAiMoveIfNeeded();
}

function onNewRound(): void {
  resetRound();
}

function onResetScores(): void {
  state.scores = createEmptyScores();
  resetRound();
}

function onHostGame(): void {
  state.errorMessage = null;
  state.onlineRole = 'host';
  state.onlinePhase = 'hosting';
  state.roomCode = generateRoomCode();
  state.copiedLink = false;
  peer.host(state.roomCode);
  render();
}

function onJoinInputChange(value: string): void {
  state.joinInput = normalizeRoomCode(value);
  const joinBtn = root!.querySelector('.join-row button[type="submit"]') as HTMLButtonElement | null;
  if (joinBtn) {
    joinBtn.disabled = state.joinInput.length < 4;
  }
}

function onJoinGame(): void {
  const code = normalizeRoomCode(state.joinInput);
  if (code.length < 4) {
    state.errorMessage = 'Please enter a valid room code.';
    render();
    return;
  }
  state.errorMessage = null;
  state.onlineRole = 'guest';
  state.onlinePhase = 'joining';
  state.roomCode = code;
  peer.join(code);
  render();
}

async function onCopyInvite(): Promise<void> {
  if (!state.roomCode) return;
  const inviteUrl = buildInviteUrl(state.roomCode);
  try {
    await navigator.clipboard.writeText(inviteUrl);
    state.copiedLink = true;
    render();
    if (copyTimer !== null) window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      state.copiedLink = false;
      render();
    }, 2000);
  } catch {
    state.errorMessage = `Copy this link: ${inviteUrl}`;
    render();
  }
}

function onLeaveOnline(): void {
  peer.leave();
  clearRoomCodeFromUrl();
  state.onlinePhase = 'idle';
  state.onlineRole = null;
  state.rematchState = 'none';
  state.roomCode = '';
  state.errorMessage = null;
  state.board = createEmptyBoard();
  state.nextTurn = 'X';
  render();
}

function onRequestRematch(): void {
  state.rematchState = 'sent';
  peer.send({ type: 'rematch_request' });
  render();
}

function onAcceptRematch(): void {
  if (peer.role === 'host') {
    startOnlineRematchAsHost();
  } else {
    state.rematchState = 'none';
    peer.send({ type: 'rematch_accept' });
    render();
  }
}

render();
