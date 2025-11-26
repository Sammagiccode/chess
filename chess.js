const board = document.getElementById("chessBoard");

const pieces = {
  'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚', 'p': '♟',
  'R': '♖', 'N': '♘', 'B': '♗', 'Q': '♕', 'K': '♔', 'P': '♙'
};

let boardState = [
  ['r','n','b','q','k','b','n','r'],
  ['p','p','p','p','p','p','p','p'],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['P','P','P','P','P','P','P','P'],
  ['R','N','B','Q','K','B','N','R']
];

let hasMoved = {
  'whiteK': false,
  'whiteR0': false,
  'whiteR7': false,
  'blackK': false,
  'blackR0': false,
  'blackR7': false
};

let enPassant = null;
let selected = null;
let currentPlayer = 'white';
let legalMoves = [];
let capturedByWhite = [];
let capturedByBlack = [];

function renderBoard() {
  board.innerHTML = '';
  const whiteInCheck = isKingInCheck(boardState, true);
  const blackInCheck = isKingInCheck(boardState, false);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const square = document.createElement("div");
      square.classList.add("square");
      square.classList.add((row + col) % 2 === 0 ? "light" : "dark");
      square.dataset.row = row;
      square.dataset.col = col;

      const piece = boardState[row][col];
      if (piece) square.textContent = pieces[piece];

      // Highlight selected
      if (selected && selected.row === row && selected.col === col) {
        square.style.outline = "3px solid yellow";
      }

      // Highlight legal moves with dot
      if (selected && legalMoves.some(m => m.row === row && m.col === col)) {
        square.classList.add("legal-move");
      }

      // Highlight king in check
      if ((piece === 'K' && whiteInCheck) || (piece === 'k' && blackInCheck)) {
        square.style.background = '#e06666';
      }

      // Add rank (number) in bottom-left of first column
      if (col === 0) {
        const rank = document.createElement('span');
        rank.className = 'corner-notation rank-notation';
        rank.textContent = 8 - row;
        square.appendChild(rank);
      }
      // Add file (letter) in bottom-right of last row
      if (row === 7) {
        const file = document.createElement('span');
        file.className = 'corner-notation file-notation';
        file.textContent = String.fromCharCode(97 + col);
        square.appendChild(file);
      }

      square.addEventListener('click', () => handleSquareClick(row, col));
      board.appendChild(square);
    }
  }
}

function isCurrentPlayerPiece(piece) {
  return (currentPlayer === 'white' && piece === piece.toUpperCase()) ||
         (currentPlayer === 'black' && piece === piece.toLowerCase());
}

function handleSquareClick(row, col) {
  const piece = boardState[row][col];
  const isWhite = currentPlayer === 'white';

  // If king is in check, only allow selecting pieces that can resolve the check
  if (isKingInCheck(boardState, isWhite)) {
    if (piece && isCurrentPlayerPiece(piece)) {
      legalMoves = getLegalMoves({row, col});
      const resolvingMoves = legalMoves.filter(move => {
        const newBoard = boardState.map(r => r.slice());
        newBoard[move.row][move.col] = newBoard[row][col];
        newBoard[row][col] = '';
        handleCastlingSim(piece, row, col, move.row, move.col, newBoard);
        // En passant simulation
        if (
          piece.toLowerCase() === 'p' &&
          enPassant &&
          move.row === enPassant.row &&
          move.col === enPassant.col
        ) {
          const dir = piece === 'P' ? 1 : -1;
          newBoard[move.row + dir][move.col] = '';
        }
        return !isKingInCheck(newBoard, isWhite);
      });
      if (resolvingMoves.length > 0) {
        selected = {row, col};
        renderBoard();
        return;
      }
    }
    if (selected) {
      if (isValidMove(selected, {row, col})) {
        makeMove(selected, {row, col});
      } else {
        selected = null;
        legalMoves = [];
        renderBoard();
      }
    }
    return;
  }

  if (selected) {
    if (isValidMove(selected, {row, col})) {
      makeMove(selected, {row, col});
      legalMoves = [];
    } else {
      selected = null;
      legalMoves = [];
      renderBoard();
    }
  } else if (piece && isCurrentPlayerPiece(piece)) {
    selected = {row, col};
    legalMoves = getLegalMoves(selected);
    renderBoard();
  }
}

function makeMove(from, to) {
  const fromPiece = boardState[from.row][from.col];
  const toPiece = boardState[to.row][to.col];

  // --- En passant capture ---
  if (
    fromPiece.toLowerCase() === 'p' &&
    enPassant &&
    to.row === enPassant.row &&
    to.col === enPassant.col
  ) {
    const dir = fromPiece === 'P' ? 1 : -1;
    const capturedPiece = boardState[to.row + dir][to.col];
    if (capturedPiece) {
      if (currentPlayer === 'white') capturedByWhite.push(capturedPiece);
      else capturedByBlack.push(capturedPiece);
    }
    boardState[to.row + dir][to.col] = '';
  } else if (toPiece) {
    // Normal capture
    if (currentPlayer === 'white') capturedByWhite.push(toPiece);
    else capturedByBlack.push(toPiece);
  }

  // Castling logic
  handleCastling(fromPiece, from.row, from.col, to.row, to.col, boardState);

  // Track king/rook moves for castling rights
  if (fromPiece === 'K') {
    hasMoved.whiteK = true;
    if (from.row === 7 && from.col === 0) hasMoved.whiteR0 = true;
    if (from.row === 7 && from.col === 7) hasMoved.whiteR7 = true;
  }
  if (fromPiece === 'k') {
    hasMoved.blackK = true;
    if (from.row === 0 && from.col === 0) hasMoved.blackR0 = true;
    if (from.row === 0 && from.col === 7) hasMoved.blackR7 = true;
  }
  if (fromPiece === 'R' && from.row === 7 && from.col === 0) hasMoved.whiteR0 = true;
  if (fromPiece === 'R' && from.row === 7 && from.col === 7) hasMoved.whiteR7 = true;
  if (fromPiece === 'r' && from.row === 0 && from.col === 0) hasMoved.blackR0 = true;
  if (fromPiece === 'r' && from.row === 0 && from.col === 7) hasMoved.blackR7 = true;

  // --- Set en passant square ---
  if (
    fromPiece.toLowerCase() === 'p' &&
    Math.abs(to.row - from.row) === 2
  ) {
    enPassant = {
      row: (from.row + to.row) / 2,
      col: from.col
    };
  } else {
    enPassant = null;
  }

  boardState[to.row][to.col] = fromPiece;
  boardState[from.row][from.col] = '';
  selected = null;
  currentPlayer = currentPlayer === 'white' ? 'black' : 'white';
  renderBoard();

  // --- Checkmate detection and popup ---
  const isWhiteTurn = currentPlayer === 'white';
  if (isCheckmate(isWhiteTurn)) {
    setTimeout(() => {
      showCheckmateModal(isWhiteTurn ? 'Black' : 'White');
    }, 100);
  }
}

function handleCastling(piece, fromRow, fromCol, toRow, toCol, boardArr) {
  // White king-side
  if (piece === 'K' && fromRow === 7 && fromCol === 4 && toRow === 7 && toCol === 6) {
    boardArr[7][5] = 'R';
    boardArr[7][7] = '';
    hasMoved.whiteK = true;
    hasMoved.whiteR7 = true;
  }
  // White queen-side
  if (piece === 'K' && fromRow === 7 && fromCol === 4 && toRow === 7 && toCol === 2) {
    boardArr[7][3] = 'R';
    boardArr[7][0] = '';
    hasMoved.whiteK = true;
    hasMoved.whiteR0 = true;
  }
  // Black king-side
  if (piece === 'k' && fromRow === 0 && fromCol === 4 && toRow === 0 && toCol === 6) {
    boardArr[0][5] = 'r';
    boardArr[0][7] = '';
    hasMoved.blackK = true;
    hasMoved.blackR7 = true;
  }
  // Black queen-side
  if (piece === 'k' && fromRow === 0 && fromCol === 4 && toRow === 0 && toCol === 2) {
    boardArr[0][3] = 'r';
    boardArr[0][0] = '';
    hasMoved.blackK = true;
    hasMoved.blackR0 = true;
  }
}

// For simulation (does not update hasMoved)
function handleCastlingSim(piece, fromRow, fromCol, toRow, toCol, boardArr) {
  if (piece === 'K' && fromRow === 7 && fromCol === 4 && toRow === 7 && toCol === 6) {
    boardArr[7][5] = 'R'; boardArr[7][7] = '';
  }
  if (piece === 'K' && fromRow === 7 && fromCol === 4 && toRow === 7 && toCol === 2) {
    boardArr[7][3] = 'R'; boardArr[7][0] = '';
  }
  if (piece === 'k' && fromRow === 0 && fromCol === 4 && toRow === 0 && toCol === 6) {
    boardArr[0][5] = 'r'; boardArr[0][7] = '';
  }
  if (piece === 'k' && fromRow === 0 && fromCol === 4 && toRow === 0 && toCol === 2) {
    boardArr[0][3] = 'r'; boardArr[0][0] = '';
  }
}

function isValidMove(from, to) {
  const piece = boardState[from.row][from.col];
  const isWhite = piece === piece.toUpperCase();

  // If king is in check, only allow moves that resolve the check
  if (isKingInCheck(boardState, isWhite)) {
    const legalMoves = getLegalMoves(from);
    for (const move of legalMoves) {
      if (move.row === to.row && move.col === to.col) {
        const newBoard = boardState.map(row => row.slice());
        newBoard[to.row][to.col] = newBoard[from.row][from.col];
        newBoard[from.row][from.col] = '';
        handleCastlingSim(piece, from.row, from.col, to.row, to.col, newBoard);
        // En passant simulation
        if (
          piece.toLowerCase() === 'p' &&
          enPassant &&
          to.row === enPassant.row &&
          to.col === enPassant.col
        ) {
          const dir = piece === 'P' ? 1 : -1;
          newBoard[to.row + dir][to.col] = '';
        }
        if (!isKingInCheck(newBoard, isWhite)) {
          return true;
        }
      }
    }
    return false;
  }

  // If not in check, allow any legal move that doesn't put king in check
  const legalMoves = getLegalMoves(from);
  for (const move of legalMoves) {
    if (move.row === to.row && move.col === to.col) {
      const newBoard = boardState.map(row => row.slice());
      newBoard[to.row][to.col] = newBoard[from.row][from.col];
      newBoard[from.row][from.col] = '';
      handleCastlingSim(piece, from.row, from.col, to.row, to.col, newBoard);
      // En passant simulation
      if (
        piece.toLowerCase() === 'p' &&
        enPassant &&
        to.row === enPassant.row &&
        to.col === enPassant.col
      ) {
        const dir = piece === 'P' ? 1 : -1;
        newBoard[to.row + dir][to.col] = '';
      }
      if (!isKingInCheck(newBoard, isWhite)) {
        return true;
      }
    }
  }
  return false;
}

function getLegalMoves(from, customBoard = boardState) {
  const piece = customBoard[from.row][from.col];
  const moves = [];
  if (!piece) return moves;

  const isWhite = piece === piece.toUpperCase();
  const direction = isWhite ? -1 : 1;

  // Pawn moves
  if (piece.toLowerCase() === 'p') {
    const startRow = isWhite ? 6 : 1;
    // Forward move
    if (inBounds(from.row + direction, from.col) && !customBoard[from.row + direction][from.col]) {
      moves.push({row: from.row + direction, col: from.col});
      // Double move from start
      if (from.row === startRow && !customBoard[from.row + 2 * direction][from.col]) {
        moves.push({row: from.row + 2 * direction, col: from.col});
      }
    }
    // Captures
    for (let dc of [-1, 1]) {
      const r = from.row + direction, c = from.col + dc;
      if (inBounds(r, c) && customBoard[r][c] && isCurrentPlayerPieceSim(customBoard[r][c], isWhite) === false) {
        moves.push({row: r, col: c});
      }
      // --- En passant move ---
      if (
        enPassant &&
        enPassant.row === r &&
        enPassant.col === c &&
        from.row === (isWhite ? 3 : 4)
      ) {
        moves.push({row: r, col: c});
      }
    }
  }

  // Knight moves
  else if (piece.toLowerCase() === 'n') {
    for (let [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const r = from.row + dr, c = from.col + dc;
      if (inBounds(r, c) && (!customBoard[r][c] || isCurrentPlayerPieceSim(customBoard[r][c], isWhite) === false)) {
        moves.push({row: r, col: c});
      }
    }
  }

  // Bishop moves
  else if (piece.toLowerCase() === 'b') {
    for (let [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
      for (let i = 1; i < 8; i++) {
        const r = from.row + dr * i, c = from.col + dc * i;
        if (!inBounds(r, c)) break;
        if (!customBoard[r][c]) {
          moves.push({row: r, col: c});
        } else {
          if (isCurrentPlayerPieceSim(customBoard[r][c], isWhite) === false) moves.push({row: r, col: c});
          break;
        }
      }
    }
  }

  // Rook moves
  else if (piece.toLowerCase() === 'r') {
    for (let [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      for (let i = 1; i < 8; i++) {
        const r = from.row + dr * i, c = from.col + dc * i;
        if (!inBounds(r, c)) break;
        if (!customBoard[r][c]) {
          moves.push({row: r, col: c});
        } else {
          if (isCurrentPlayerPieceSim(customBoard[r][c], isWhite) === false) moves.push({row: r, col: c});
          break;
        }
      }
    }
  }

  // Queen moves
  else if (piece.toLowerCase() === 'q') {
    for (let [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]) {
      for (let i = 1; i < 8; i++) {
        const r = from.row + dr * i, c = from.col + dc * i;
        if (!inBounds(r, c)) break;
        if (!customBoard[r][c]) {
          moves.push({row: r, col: c});
        } else {
          if (isCurrentPlayerPieceSim(customBoard[r][c], isWhite) === false) moves.push({row: r, col: c});
          break;
        }
      }
    }
  }

  // King moves (including basic castling)
  else if (piece.toLowerCase() === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = from.row + dr, c = from.col + dc;
        if (inBounds(r, c) && (!customBoard[r][c] || isCurrentPlayerPieceSim(customBoard[r][c], isWhite) === false)) {
          moves.push({row: r, col: c});
        }
      }
    }
    // Basic castling (no check detection here, handled in isValidMove)
    if (isWhite && !hasMoved.whiteK && from.row === 7 && from.col === 4) {
      // King-side
      if (!hasMoved.whiteR7 && !customBoard[7][5] && !customBoard[7][6]) {
        moves.push({row: 7, col: 6});
      }
      // Queen-side
      if (!hasMoved.whiteR0 && !customBoard[7][1] && !customBoard[7][2] && !customBoard[7][3]) {
        moves.push({row: 7, col: 2});
      }
    }
    if (!isWhite && !hasMoved.blackK && from.row === 0 && from.col === 4) {
      // King-side
      if (!hasMoved.blackR7 && !customBoard[0][5] && !customBoard[0][6]) {
        moves.push({row: 0, col: 6});
      }
      // Queen-side
      if (!hasMoved.blackR0 && !customBoard[0][1] && !customBoard[0][2] && !customBoard[0][3]) {
        moves.push({row: 0, col: 2});
      }
    }
  }

  return moves;
}

function inBounds(row, col) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function isCurrentPlayerPieceSim(piece, isWhite) {
  return (isWhite && piece === piece.toUpperCase()) ||
         (!isWhite && piece === piece.toLowerCase());
}

function findKing(board, isWhite) {
  const king = isWhite ? 'K' : 'k';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (board[row][col] === king) return {row, col};
    }
  }
  return null;
}

function isSquareAttacked(board, row, col, byWhite) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if ((byWhite && piece === piece.toUpperCase()) ||
          (!byWhite && piece === piece.toLowerCase())) {
        const moves = getLegalMoves({row: r, col: c}, board, true);
        if (moves.some(m => m.row === row && m.col === col)) {
          return true;
        }
      }
    }
  }
  return false;
}

function isKingInCheck(board, isWhite) {
  const kingPos = findKing(board, isWhite);
  if (!kingPos) return false;
  return isSquareAttacked(board, kingPos.row, kingPos.col, !isWhite);
}

function isCheckmate(isWhite) {
  if (!isKingInCheck(boardState, isWhite)) return false;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = boardState[row][col];
      if (!piece) continue;
      if ((isWhite && piece === piece.toUpperCase()) ||
          (!isWhite && piece === piece.toLowerCase())) {
        const legalMoves = getLegalMoves({row, col});
        for (const move of legalMoves) {
          const newBoard = boardState.map(r => r.slice());
          newBoard[move.row][move.col] = newBoard[row][col];
          newBoard[row][col] = '';
          handleCastlingSim(piece, row, col, move.row, move.col, newBoard);
          // En passant simulation
          if (
            piece.toLowerCase() === 'p' &&
            enPassant &&
            move.row === enPassant.row &&
            move.col === enPassant.col
          ) {
            const dir = piece === 'P' ? 1 : -1;
            newBoard[move.row + dir][move.col] = '';
          }
          if (!isKingInCheck(newBoard, isWhite)) {
            return false;
          }
        }
      }
    }
  }
  return true;
}

// Modal popup for checkmate
function showCheckmateModal(winner) {
  const modal = document.getElementById('checkmateModal');
  let modalTitle = document.getElementById('modalTitle');
  if (!modalTitle) {
    modalTitle = document.createElement('h2');
    modalTitle.id = 'modalTitle';
    modal.querySelector('.modal-content').appendChild(modalTitle);
  }
  modalTitle.textContent = `Checkmate! ${winner} wins!`;
  modal.style.display = 'flex';
}

// Close modal and restart handlers
document.getElementById('closeModal').onclick = function() {
  document.getElementById('checkmateModal').style.display = 'none';
};
document.getElementById('modalRestartBtn').onclick = function() {
  document.getElementById('checkmateModal').style.display = 'none';
  document.getElementById('restartBtn').click();
};

// Restart button logic
document.getElementById('restartBtn').onclick = () => {
  boardState = [
    ['r','n','b','q','k','b','n','r'],
    ['p','p','p','p','p','p','p','p'],
    ['','','','','','','',''],
    ['','','','','','','',''],
    ['','','','','','','',''],
    ['','','','','','','',''],
    ['P','P','P','P','P','P','P','P'],
    ['R','N','B','Q','K','B','N','R']
  ];
  hasMoved = {
    'whiteK': false,
    'whiteR0': false,
    'whiteR7': false,
    'blackK': false,
    'blackR0': false,
    'blackR7': false
  };
  enPassant = null;
  selected = null;
  currentPlayer = 'white';
  renderBoard();
};

renderBoard();