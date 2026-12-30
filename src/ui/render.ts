import { type Difficulty } from '../game/ai.ts';
import { type Board, type Scores, type SymbolMark, checkWinner, isDraw } from '../game/engine.ts';

export type GameMode = 'computer' | 'online' | 'local';
export type OnlinePhase = 'idle' | 'hosting' | 'joining' | 'playing';

export interface AppState {
  mode: GameMode;
  board: Board;
  nextTurn: SymbolMark;
  scores: Scores;

  // Computer mode
  difficulty: Difficulty;
  humanSymbol: SymbolMark;
  aiThinking: boolean;

  // Online mode
  onlinePhase: OnlinePhase;
  onlineRole: 'host' | 'guest' | null;
  roomCode: string;
  joinInput: string;
  hostSymbol: SymbolMark;
  rematchState: 'none' | 'sent' | 'received';
  copiedLink: boolean;

  // Alerts
  errorMessage: string | null;
}

export interface UIHandlers {
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onSelectHumanSymbol: (symbol: SymbolMark) => void;
  onCellClick: (index: number) => void;
  onNewRound: () => void;
  onResetScores: () => void;
  onHostGame: () => void;
  onJoinInputChange: (value: string) => void;
  onJoinGame: () => void;
  onCopyInvite: () => void;
  onLeaveOnline: () => void;
  onRequestRematch: () => void;
  onAcceptRematch: () => void;
}

export function getPlayerMarkOnline(state: AppState): SymbolMark | null {
  if (state.mode !== 'online' || !state.onlineRole) return null;
  return state.onlineRole === 'host'
    ? state.hostSymbol
    : state.hostSymbol === 'X'
      ? 'O'
      : 'X';
}

function getStatusInfo(state: AppState): { text: string; tone: string } {
  const win = checkWinner(state.board);
  const draw = isDraw(state.board);

  if (state.mode === 'online' && state.onlinePhase !== 'playing') {
    if (state.onlinePhase === 'hosting') {
      return { text: 'Waiting for your friend to join…', tone: 'muted' };
    }
    if (state.onlinePhase === 'joining') {
      return { text: 'Connecting to room…', tone: 'muted' };
    }
    return { text: 'Host a room or enter a code to play', tone: 'muted' };
  }

  if (win) {
    if (state.mode === 'computer') {
      return {
        text: win.winner === state.humanSymbol ? 'You win! 🎉' : 'Computer wins!',
        tone: 'win',
      };
    }
    if (state.mode === 'online') {
      const myMark = getPlayerMarkOnline(state);
      return {
        text: win.winner === myMark ? 'You win! 🎉' : 'Your friend wins!',
        tone: 'win',
      };
    }
    return { text: `Player ${win.winner} wins! 🎉`, tone: 'win' };
  }

  if (draw) {
    return { text: "It's a draw!", tone: 'muted' };
  }

  if (state.mode === 'computer') {
    if (state.aiThinking || state.nextTurn !== state.humanSymbol) {
      return { text: 'Computer is thinking…', tone: state.nextTurn.toLowerCase() };
    }
    return { text: `Your turn (${state.humanSymbol})`, tone: state.nextTurn.toLowerCase() };
  }

  if (state.mode === 'online') {
    const myMark = getPlayerMarkOnline(state);
    if (state.nextTurn === myMark) {
      return { text: `Your turn (${myMark})`, tone: state.nextTurn.toLowerCase() };
    }
    return { text: `Friend's turn (${state.nextTurn})`, tone: state.nextTurn.toLowerCase() };
  }

  return { text: `Player ${state.nextTurn}'s turn`, tone: state.nextTurn.toLowerCase() };
}

function getScoreLabels(state: AppState): { x: string; o: string } {
  if (state.mode === 'computer') {
    return state.humanSymbol === 'X'
      ? { x: 'You (X)', o: 'CPU (O)' }
      : { x: 'CPU (X)', o: 'You (O)' };
  }
  if (state.mode === 'online') {
    const myMark = getPlayerMarkOnline(state);
    if (myMark === 'X') return { x: 'You (X)', o: 'Friend (O)' };
    if (myMark === 'O') return { x: 'Friend (X)', o: 'You (O)' };
  }
  return { x: 'Player X', o: 'Player O' };
}

export function renderApp(root: HTMLElement, state: AppState, handlers: UIHandlers): void {
  const win = checkWinner(state.board);
  const draw = isDraw(state.board);
  const gameOver = win !== null || draw;
  const status = getStatusInfo(state);
  const labels = getScoreLabels(state);
  const myOnlineMark = getPlayerMarkOnline(state);

  const canInteractBoard =
    !gameOver &&
    ((state.mode === 'local') ||
      (state.mode === 'computer' && !state.aiThinking && state.nextTurn === state.humanSymbol) ||
      (state.mode === 'online' &&
        state.onlinePhase === 'playing' &&
        state.nextTurn === myOnlineMark));

  root.innerHTML = '';

  const shell = el('main', 'shell');

  // Header
  const header = el('header', 'header');
  const title = el('h1', 'title');
  title.innerHTML = `<span class="mark-x">X</span> Tic-Tac-Toe <span class="mark-o">O</span>`;
  const subtitle = el('p', 'subtitle', 'Play vs Computer, with a friend online, or locally');
  header.append(title, subtitle);
  shell.append(header);

  // Mode Tabs
  const tabs = el('div', 'tabs');
  tabs.setAttribute('role', 'tablist');
  const tabDefs: { mode: GameMode; label: string }[] = [
    { mode: 'computer', label: 'Vs Computer' },
    { mode: 'online', label: 'With Friend' },
    { mode: 'local', label: 'Local 2P' },
  ];
  for (const def of tabDefs) {
    const btn = el('button', `tab${state.mode === def.mode ? ' active' : ''}`, def.label);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(state.mode === def.mode));
    btn.addEventListener('click', () => handlers.onSelectMode(def.mode));
    tabs.append(btn);
  }
  shell.append(tabs);

  // Mode-specific panel
  if (state.mode === 'computer') {
    const panel = el('section', 'panel');

    const diffRow = el('div', 'panel-row');
    diffRow.append(el('span', 'label', 'Difficulty'));
    const diffGroup = el('div', 'pill-group');
    const diffs: { value: Difficulty; label: string }[] = [
      { value: 'easy', label: 'Easy' },
      { value: 'medium', label: 'Medium' },
      { value: 'hard', label: 'Unbeatable' },
    ];
    for (const d of diffs) {
      const pill = el('button', `pill${state.difficulty === d.value ? ' active' : ''}`, d.label);
      pill.type = 'button';
      pill.addEventListener('click', () => handlers.onSelectDifficulty(d.value));
      diffGroup.append(pill);
    }
    diffRow.append(diffGroup);

    const symRow = el('div', 'panel-row');
    symRow.append(el('span', 'label', 'You play as'));
    const symGroup = el('div', 'pill-group');
    for (const sym of ['X', 'O'] as const) {
      const pill = el('button', `pill${state.humanSymbol === sym ? ' active' : ''}`, sym);
      pill.type = 'button';
      pill.addEventListener('click', () => handlers.onSelectHumanSymbol(sym));
      symGroup.append(pill);
    }
    symRow.append(symGroup);

    panel.append(diffRow, symRow);
    shell.append(panel);
  } else if (state.mode === 'online') {
    const panel = el('section', 'panel');

    if (state.onlinePhase === 'idle') {
      const actions = el('div', 'online-actions');
      const hostBtn = el('button', 'btn btn-primary', 'Host New Game');
      hostBtn.type = 'button';
      hostBtn.addEventListener('click', handlers.onHostGame);

      const joinRow = el('form', 'join-row');
      const input = document.createElement('input');
      input.className = 'input';
      input.type = 'text';
      input.placeholder = 'Enter room code';
      input.maxLength = 8;
      input.autocomplete = 'off';
      input.value = state.joinInput;
      input.setAttribute('aria-label', 'Room code');
      input.addEventListener('input', () => {
        handlers.onJoinInputChange(input.value);
      });

      const joinBtn = el('button', 'btn', 'Join');
      joinBtn.type = 'submit';
      joinBtn.disabled = state.joinInput.trim().length < 4;

      joinRow.addEventListener('submit', (e) => {
        e.preventDefault();
        handlers.onJoinGame();
      });

      joinRow.append(input, joinBtn);
      actions.append(hostBtn, joinRow);
      panel.append(actions);
    } else if (state.onlinePhase === 'hosting') {
      const banner = el('div', 'room-banner');
      banner.append(el('span', 'label', 'Share this room code'));
      banner.append(el('div', 'room-code', state.roomCode || '••••••'));

      const waiting = el('div', 'waiting-indicator');
      waiting.append(el('span', 'pulse-dot'), el('span', '', 'Waiting for friend to connect…'));
      banner.append(waiting);

      const btnRow = el('div', 'btn-row');
      const copyBtn = el(
        'button',
        'btn btn-primary',
        state.copiedLink ? 'Invite Link Copied!' : 'Copy Invite Link',
      );
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', handlers.onCopyInvite);

      const cancelBtn = el('button', 'btn btn-danger', 'Cancel');
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', handlers.onLeaveOnline);

      btnRow.append(copyBtn, cancelBtn);
      banner.append(btnRow);
      panel.append(banner);
    } else if (state.onlinePhase === 'joining') {
      const banner = el('div', 'room-banner');
      const waiting = el('div', 'waiting-indicator');
      waiting.append(
        el('span', 'pulse-dot'),
        el('span', '', `Connecting to room ${state.roomCode}…`),
      );
      const cancelBtn = el('button', 'btn btn-danger', 'Cancel');
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', handlers.onLeaveOnline);
      banner.append(waiting, cancelBtn);
      panel.append(banner);
    } else if (state.onlinePhase === 'playing') {
      const row = el('div', 'panel-row');
      const info = el(
        'span',
        'label',
        `Room ${state.roomCode} • You are ${myOnlineMark ?? '?'}`,
      );
      const leaveBtn = el('button', 'btn btn-danger', 'Leave Room');
      leaveBtn.type = 'button';
      leaveBtn.style.padding = '5px 10px';
      leaveBtn.style.fontSize = '0.78rem';
      leaveBtn.addEventListener('click', handlers.onLeaveOnline);
      row.append(info, leaveBtn);
      panel.append(row);
    }

    shell.append(panel);
  }

  // Error alert
  if (state.errorMessage) {
    const alert = el('div', 'alert', state.errorMessage);
    alert.setAttribute('role', 'alert');
    shell.append(alert);
  }

  // Scoreboard
  const showBoard = state.mode !== 'online' || state.onlinePhase === 'playing';
  if (showBoard) {
    const scoreboard = el('section', 'scoreboard');
    scoreboard.setAttribute('aria-label', 'Scoreboard');

    const xCard = el(
      'div',
      `score-card${!gameOver && state.nextTurn === 'X' ? ' active-x' : ''}`,
    );
    xCard.append(el('div', 'score-label x', labels.x), el('div', 'score-value', String(state.scores.X)));

    const dCard = el('div', 'score-card');
    dCard.append(el('div', 'score-label', 'Draws'), el('div', 'score-value', String(state.scores.draws)));

    const oCard = el(
      'div',
      `score-card${!gameOver && state.nextTurn === 'O' ? ' active-o' : ''}`,
    );
    oCard.append(el('div', 'score-label o', labels.o), el('div', 'score-value', String(state.scores.O)));

    scoreboard.append(xCard, dCard, oCard);
    shell.append(scoreboard);

    // Status
    const statusEl = el('div', `status ${status.tone}`, status.text);
    statusEl.setAttribute('aria-live', 'polite');
    shell.append(statusEl);

    // Grid Board
    const boardEl = el('section', 'board');
    boardEl.setAttribute('role', 'grid');
    boardEl.setAttribute('aria-label', 'Tic-Tac-Toe board');

    for (let i = 0; i < 9; i += 1) {
      const value = state.board[i];
      const isWinCell = win?.line.includes(i) ?? false;
      const classes = ['cell'];
      if (value === 'X') classes.push('mark-x');
      if (value === 'O') classes.push('mark-o');
      if (isWinCell) classes.push('win-cell');

      const cellBtn = document.createElement('button');
      cellBtn.type = 'button';
      cellBtn.className = classes.join(' ');
      cellBtn.disabled = !canInteractBoard || value !== null;
      cellBtn.setAttribute(
        'aria-label',
        value ? `Cell ${i + 1}: ${value}` : `Cell ${i + 1}: empty`,
      );
      if (value) {
        cellBtn.append(el('span', '', value));
      }
      cellBtn.addEventListener('click', () => handlers.onCellClick(i));
      boardEl.append(cellBtn);
    }

    shell.append(boardEl);

    // Footer actions
    const footer = el('div', 'footer-actions');
    if (state.mode === 'online') {
      if (gameOver) {
        if (state.rematchState === 'received') {
          const acceptBtn = el('button', 'btn btn-primary', 'Accept Rematch');
          acceptBtn.type = 'button';
          acceptBtn.addEventListener('click', handlers.onAcceptRematch);
          footer.append(acceptBtn);
        } else if (state.rematchState === 'sent') {
          const waitBtn = el('button', 'btn', 'Waiting for friend…');
          waitBtn.type = 'button';
          waitBtn.disabled = true;
          footer.append(waitBtn);
        } else {
          const rematchBtn = el('button', 'btn btn-primary', 'Rematch (Swap X/O)');
          rematchBtn.type = 'button';
          rematchBtn.addEventListener('click', handlers.onRequestRematch);
          footer.append(rematchBtn);
        }
      }
    } else {
      const newRoundBtn = el('button', 'btn btn-primary', gameOver ? 'Play Again' : 'Restart Round');
      newRoundBtn.type = 'button';
      newRoundBtn.addEventListener('click', handlers.onNewRound);

      const resetBtn = el('button', 'btn', 'Reset Scores');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', handlers.onResetScores);

      footer.append(newRoundBtn, resetBtn);
    }
    shell.append(footer);
  } else {
    const statusEl = el('div', `status ${status.tone}`, status.text);
    shell.append(statusEl);
  }

  const footnote = el('p', 'footnote');
  footnote.append(
    document.createTextNode(
      state.mode === 'online'
        ? 'Peer-to-peer via WebRTC (PeerJS) • '
        : 'Client-side only • ',
    ),
  );
  const repoLink = document.createElement('a');
  repoLink.href = 'https://github.com/adinovap20/tic-tac-toe';
  repoLink.target = '_blank';
  repoLink.rel = 'noopener noreferrer';
  repoLink.textContent = 'View on GitHub';
  footnote.append(repoLink);
  shell.append(footnote);

  root.append(shell);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
