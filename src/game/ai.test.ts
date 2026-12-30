import { describe, expect, it } from 'vitest';
import { getBestMove, getComputerMove } from './ai.ts';
import {
  type Board,
  type SymbolMark,
  checkWinner,
  createEmptyBoard,
  getAvailableMoves,
  isDraw,
  otherMark,
} from './engine.ts';

function canHumanBeatAi(board: Board, turn: SymbolMark, aiMark: SymbolMark): boolean {
  const win = checkWinner(board);
  if (win) return win.winner !== aiMark;
  if (isDraw(board)) return false;

  if (turn === aiMark) {
    const move = getBestMove(board, aiMark);
    const next = board.slice();
    next[move] = aiMark;
    return canHumanBeatAi(next, otherMark(turn), aiMark);
  }

  // Try every possible human move — if any leads to a human win, AI is beatable.
  for (const move of getAvailableMoves(board)) {
    const next = board.slice();
    next[move] = turn;
    if (canHumanBeatAi(next, otherMark(turn), aiMark)) {
      return true;
    }
  }
  return false;
}

describe('ai', () => {
  it('takes an immediate winning move', () => {
    const board: Board = ['X', 'X', null, 'O', 'O', null, null, null, null];
    expect(getBestMove(board, 'X')).toBe(2);
    expect(getComputerMove(board, 'X', 'medium')).toBe(2);
  });

  it('blocks an immediate opponent win', () => {
    const board: Board = ['X', 'X', null, 'O', null, null, null, null, null];
    expect(getBestMove(board, 'O')).toBe(2);
    expect(getComputerMove(board, 'O', 'medium')).toBe(2);
  });

  it('is never beaten when playing as X (first)', () => {
    expect(canHumanBeatAi(createEmptyBoard(), 'X', 'X')).toBe(false);
  });

  it('is never beaten when playing as O (second)', () => {
    expect(canHumanBeatAi(createEmptyBoard(), 'X', 'O')).toBe(false);
  });

  it('easy mode returns a valid available move', () => {
    const board: Board = ['X', 'O', 'X', null, 'O', null, null, 'X', null];
    const move = getComputerMove(board, 'O', 'easy');
    expect(getAvailableMoves(board)).toContain(move);
  });
});
