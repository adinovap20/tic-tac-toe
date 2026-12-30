import {
  type Board,
  type SymbolMark,
  checkWinner,
  getAvailableMoves,
  isDraw,
  otherMark,
} from './engine.ts';

export type Difficulty = 'easy' | 'medium' | 'hard';

function pickRandom(moves: number[]): number {
  return moves[Math.floor(Math.random() * moves.length)];
}

function findImmediateWinningMove(board: Board, mark: SymbolMark): number | null {
  for (const index of getAvailableMoves(board)) {
    board[index] = mark;
    const wins = checkWinner(board)?.winner === mark;
    board[index] = null;
    if (wins) {
      return index;
    }
  }
  return null;
}

function minimax(
  board: Board,
  isMaximizing: boolean,
  aiMark: SymbolMark,
  humanMark: SymbolMark,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const result = checkWinner(board);
  if (result) {
    return result.winner === aiMark ? 10 - depth : depth - 10;
  }
  if (isDraw(board)) {
    return 0;
  }

  const moves = getAvailableMoves(board);

  if (isMaximizing) {
    let bestScore = -Infinity;
    for (const index of moves) {
      board[index] = aiMark;
      const score = minimax(board, false, aiMark, humanMark, depth + 1, alpha, beta);
      board[index] = null;
      if (score > bestScore) bestScore = score;
      if (score > alpha) alpha = score;
      if (beta <= alpha) break;
    }
    return bestScore;
  } else {
    let bestScore = Infinity;
    for (const index of moves) {
      board[index] = humanMark;
      const score = minimax(board, true, aiMark, humanMark, depth + 1, alpha, beta);
      board[index] = null;
      if (score < bestScore) bestScore = score;
      if (score < beta) beta = score;
      if (beta <= alpha) break;
    }
    return bestScore;
  }
}

export function getBestMove(board: Board, aiMark: SymbolMark): number {
  const working = board.slice();
  const moves = getAvailableMoves(working);
  if (moves.length === 0) {
    throw new Error('No available moves on board');
  }
  if (moves.length === 9) {
    // Opening move: center or corner are both optimal; center is classic and fast.
    return 4;
  }

  const humanMark = otherMark(aiMark);
  let bestScore = -Infinity;
  let bestMove = moves[0];

  for (const index of moves) {
    working[index] = aiMark;
    const score = minimax(working, false, aiMark, humanMark, 1, -Infinity, Infinity);
    working[index] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = index;
    }
  }

  return bestMove;
}

export function getComputerMove(
  board: Board,
  aiMark: SymbolMark,
  difficulty: Difficulty,
): number {
  const moves = getAvailableMoves(board);
  if (moves.length === 0) {
    throw new Error('No available moves on board');
  }

  if (difficulty === 'easy') {
    return pickRandom(moves);
  }

  if (difficulty === 'medium') {
    const working = board.slice();
    const winMove = findImmediateWinningMove(working, aiMark);
    if (winMove !== null) return winMove;

    const blockMove = findImmediateWinningMove(working, otherMark(aiMark));
    if (blockMove !== null) return blockMove;

    if (working[4] === null && Math.random() < 0.6) return 4;
    return pickRandom(moves);
  }

  return getBestMove(board, aiMark);
}
