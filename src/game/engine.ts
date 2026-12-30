export type SymbolMark = 'X' | 'O';
export type CellValue = SymbolMark | null;
export type Board = CellValue[];

export interface Scores {
  X: number;
  O: number;
  draws: number;
}

export interface WinResult {
  winner: SymbolMark;
  line: readonly [number, number, number];
}

export const WINNING_LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createEmptyBoard(): Board {
  return Array<CellValue>(9).fill(null);
}

export function createEmptyScores(): Scores {
  return { X: 0, O: 0, draws: 0 };
}

export function otherMark(mark: SymbolMark): SymbolMark {
  return mark === 'X' ? 'O' : 'X';
}

export function isValidMove(board: Board, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < 9 && board[index] === null;
}

export function makeMove(board: Board, index: number, mark: SymbolMark): Board {
  if (!isValidMove(board, index)) {
    throw new Error(`Invalid move at index ${index}`);
  }
  const next = board.slice();
  next[index] = mark;
  return next;
}

export function getAvailableMoves(board: Board): number[] {
  const moves: number[] = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === null) {
      moves.push(i);
    }
  }
  return moves;
}

export function checkWinner(board: Board): WinResult | null {
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark !== null && mark === board[b] && mark === board[c]) {
      return { winner: mark, line };
    }
  }
  return null;
}

export function isDraw(board: Board): boolean {
  return checkWinner(board) === null && board.every((cell) => cell !== null);
}

export function isGameOver(board: Board): boolean {
  return checkWinner(board) !== null || isDraw(board);
}
