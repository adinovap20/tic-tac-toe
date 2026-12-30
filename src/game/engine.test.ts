import { describe, expect, it } from 'vitest';
import {
  WINNING_LINES,
  checkWinner,
  createEmptyBoard,
  getAvailableMoves,
  isDraw,
  isGameOver,
  isValidMove,
  makeMove,
  otherMark,
} from './engine.ts';

describe('engine', () => {
  it('creates an empty 9-cell board', () => {
    const board = createEmptyBoard();
    expect(board).toHaveLength(9);
    expect(board.every((cell) => cell === null)).toBe(true);
  });

  it('alternates marks properly', () => {
    expect(otherMark('X')).toBe('O');
    expect(otherMark('O')).toBe('X');
  });

  it('applies moves immutably and rejects invalid moves', () => {
    const board = createEmptyBoard();
    const next = makeMove(board, 4, 'X');
    expect(board[4]).toBeNull();
    expect(next[4]).toBe('X');
    expect(isValidMove(next, 4)).toBe(false);
    expect(isValidMove(next, -1)).toBe(false);
    expect(isValidMove(next, 9)).toBe(false);
    expect(() => makeMove(next, 4, 'O')).toThrow();
  });

  it('detects all 8 winning lines for both X and O', () => {
    for (const mark of ['X', 'O'] as const) {
      for (const line of WINNING_LINES) {
        const board = createEmptyBoard();
        for (const idx of line) {
          board[idx] = mark;
        }
        const result = checkWinner(board);
        expect(result).toEqual({ winner: mark, line });
        expect(isDraw(board)).toBe(false);
        expect(isGameOver(board)).toBe(true);
      }
    }
  });

  it('detects a draw correctly', () => {
    // X O X
    // X O O
    // O X X
    const board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'] as const;
    expect(checkWinner([...board])).toBeNull();
    expect(isDraw([...board])).toBe(true);
    expect(isGameOver([...board])).toBe(true);
    expect(getAvailableMoves([...board])).toEqual([]);
  });
});
