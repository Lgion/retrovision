import {
  applyMove,
  canGoToFoundation,
  canStackCards,
  createInitialBoard,
  dealCascades,
  findSafeAutoFoundationMove,
  getFoundationTotal,
  getFreeCellMode,
  isGameWon
} from './engine.js';

/**
 * File de priorité binaire (max-heap) légère pour la recherche gloutonne bornée.
 */
class MaxHeap {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  push(item) {
    this.items.push(item);
    let idx = this.items.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[parent].priority >= this.items[idx].priority) break;
      [this.items[parent], this.items[idx]] = [this.items[idx], this.items[parent]];
      idx = parent;
    }
  }

  pop() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      let idx = 0;
      const len = this.items.length;
      while (true) {
        let largest = idx;
        const left = (idx << 1) + 1;
        const right = left + 1;
        if (left < len && this.items[left].priority > this.items[largest].priority) {
          largest = left;
        }
        if (right < len && this.items[right].priority > this.items[largest].priority) {
          largest = right;
        }
        if (largest === idx) break;
        [this.items[idx], this.items[largest]] = [this.items[largest], this.items[idx]];
        idx = largest;
      }
    }
    return top;
  }
}

function hashBoard(board) {
  const f = `${board.foundations['♥']},${board.foundations['♦']},${board.foundations['♣']},${board.foundations['♠']}`;
  const fc = board.freeCells
    .map((c) => (c ? c.id : ''))
    .sort()
    .join(',');
  const cols = board.cascades
    .map((col) => col.map((c) => c.id).join('.'))
    .sort()
    .join('|');
  return `${f};${fc};${cols}`;
}

function settleSafeAutoMoves(board, modeId) {
  let current = board;
  let guard = 0;
  while (guard < 60) {
    const autoMove = findSafeAutoFoundationMove(current, modeId);
    if (!autoMove) break;
    const res = applyMove(current, autoMove.src, autoMove.dest, modeId);
    if (!res.moved) break;
    current = res.board;
    guard++;
  }
  return current;
}

function evaluateBoard(board, stackRule) {
  const foundTotal = getFoundationTotal(board.foundations);
  let emptyFree = 0;
  for (let i = 0; i < board.freeCells.length; i++) {
    if (board.freeCells[i] === null) emptyFree++;
  }

  let emptyCols = 0;
  let orderedPairs = 0;
  let buriedPenalty = 0;

  for (let c = 0; c < board.cascades.length; c++) {
    const col = board.cascades[c];
    if (col.length === 0) {
      emptyCols++;
      continue;
    }
    for (let i = 0; i < col.length; i++) {
      const card = col[i];
      if (i > 0 && canStackCards(card, col[i - 1], stackRule)) {
        orderedPairs++;
      }
      const nextNeeded = (board.foundations[card.suit] || 0) + 1;
      if (card.rankValue === nextNeeded) {
        const depthFromTail = col.length - 1 - i;
        buriedPenalty += depthFromTail * 5;
      }
    }
  }

  return foundTotal * 40 + emptyCols * 18 + emptyFree * 7 + orderedPairs * 4 - buriedPenalty;
}

function generateCandidateMoves(board, modeId) {
  const mode = getFreeCellMode(modeId);
  const moves = [];

  // 1. Montées en fondation (non déjà traitées par l'auto-montée sûre)
  for (let i = 0; i < board.freeCells.length; i++) {
    const card = board.freeCells[i];
    if (card && canGoToFoundation(card, board.foundations)) {
      moves.push({
        src: { locType: 'freecell', index: i },
        dest: { locType: 'foundation', index: card.suit },
        bonus: 50
      });
    }
  }
  for (let c = 0; c < board.cascades.length; c++) {
    const col = board.cascades[c];
    if (col.length === 0) continue;
    const tail = col[col.length - 1];
    if (canGoToFoundation(tail, board.foundations)) {
      moves.push({
        src: { locType: 'cascade', index: c, cardIndex: col.length - 1 },
        dest: { locType: 'foundation', index: tail.suit },
        bonus: 50
      });
    }
  }

  const firstEmptyCol = board.cascades.findIndex((col) => col.length === 0);
  const firstEmptyFree = board.freeCells.findIndex((c) => c === null);

  // 2. Case libre -> colonne non vide ou 1re colonne vide
  for (let i = 0; i < board.freeCells.length; i++) {
    const card = board.freeCells[i];
    if (!card) continue;
    for (let c = 0; c < board.cascades.length; c++) {
      const targetCol = board.cascades[c];
      if (targetCol.length === 0) {
        if (c === firstEmptyCol) {
          moves.push({
            src: { locType: 'freecell', index: i },
            dest: { locType: 'cascade', index: c },
            bonus: 2
          });
        }
      } else if (canStackCards(card, targetCol[targetCol.length - 1], mode.stackRule)) {
        moves.push({
          src: { locType: 'freecell', index: i },
          dest: { locType: 'cascade', index: c },
          bonus: 18
        });
      }
    }
  }

  // 3. Colonne -> autre colonne (carte terminale ou début de suite ordonnée)
  for (let c = 0; c < board.cascades.length; c++) {
    const col = board.cascades[c];
    if (col.length === 0) continue;

    let seqStart = col.length - 1;
    while (seqStart > 0 && canStackCards(col[seqStart], col[seqStart - 1], mode.stackRule)) {
      seqStart--;
    }

    const candidateIndices = seqStart === col.length - 1 ? [seqStart] : [seqStart, col.length - 1];
    for (const startIdx of candidateIndices) {
      const leadCard = col[startIdx];
      for (let destC = 0; destC < board.cascades.length; destC++) {
        if (destC === c) continue;
        const targetCol = board.cascades[destC];
        if (targetCol.length === 0) {
          if (destC === firstEmptyCol && startIdx > 0) {
            moves.push({
              src: { locType: 'cascade', index: c, cardIndex: startIdx },
              dest: { locType: 'cascade', index: destC },
              bonus: 6
            });
          }
        } else if (canStackCards(leadCard, targetCol[targetCol.length - 1], mode.stackRule)) {
          moves.push({
            src: { locType: 'cascade', index: c, cardIndex: startIdx },
            dest: { locType: 'cascade', index: destC },
            bonus: startIdx === seqStart ? 15 : 8
          });
        }
      }
    }

    // 4. Queue de colonne -> première case libre vide
    if (firstEmptyFree !== -1 && (col.length > 1 || firstEmptyCol === -1)) {
      moves.push({
        src: { locType: 'cascade', index: c, cardIndex: col.length - 1 },
        dest: { locType: 'freecell', index: firstEmptyFree },
        bonus: 0
      });
    }
  }

  return moves;
}

/**
 * Vérifie par recherche gloutonne bornée si une donne est résoluble.
 * @param {Array<Array<Object>>} cascades
 * @param {string} modeId
 * @param {{ maxNodes?: number }} [options]
 * @returns {boolean}
 */
export function isDealSolvable(cascades, modeId, { maxNodes = 2500 } = {}) {
  const mode = getFreeCellMode(modeId);
  const startBoard = settleSafeAutoMoves(createInitialBoard(modeId, cascades), modeId);

  if (isGameWon(startBoard.foundations, modeId)) {
    return true;
  }

  const heap = new MaxHeap();
  const visited = new Set();

  const startHash = hashBoard(startBoard);
  visited.add(startHash);
  heap.push({
    board: startBoard,
    priority: evaluateBoard(startBoard, mode.stackRule)
  });

  let explored = 0;
  while (heap.size > 0 && explored < maxNodes) {
    const current = heap.pop();
    explored++;

    const candidates = generateCandidateMoves(current.board, modeId);
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const res = applyMove(current.board, cand.src, cand.dest, modeId);
      if (!res.moved) continue;

      const settled = settleSafeAutoMoves(res.board, modeId);
      if (isGameWon(settled.foundations, modeId)) {
        return true;
      }

      const h = hashBoard(settled);
      if (visited.has(h)) continue;
      visited.add(h);

      heap.push({
        board: settled,
        priority: evaluateBoard(settled, mode.stackRule) + cand.bonus
      });
    }
  }

  return false;
}

/**
 * Génère une donne pour le mode demandé.
 * Pour Zen et Facile (`verifySolvable: true`), vérifie la résolubilité avec repli propre si budget atteint.
 */
export function createVerifiedDeal(modeId, { maxAttempts = 8, maxNodes = 2200 } = {}) {
  const mode = getFreeCellMode(modeId);
  if (!mode.verifySolvable) {
    return { cascades: dealCascades(modeId), verified: false };
  }

  let fallbackCascades = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = dealCascades(modeId);
    fallbackCascades = candidate;
    if (isDealSolvable(candidate, modeId, { maxNodes })) {
      return { cascades: candidate, verified: true };
    }
  }

  return { cascades: fallbackCascades || dealCascades(modeId), verified: false };
}
