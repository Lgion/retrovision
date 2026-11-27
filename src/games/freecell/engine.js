import { createDeck, RANKS_32, RANKS_52, SUITS } from '../../utils/cards.js';
import { shuffleInPlace } from '../../utils/commonUtils.js';

export const FREE_CELL_COUNT = 4;
export const CASCADE_COUNT = 8;

export const FREECELL_MODES = {
  zen: {
    id: 'zen',
    name: 'Zen',
    fullName: 'Zen (32 cartes)',
    icon: '🟢',
    badge: '32 cartes · 4 cases',
    description: 'As à 8 dans les 4 couleurs, donne résoluble garantie et aides actives.',
    ranks: RANKS_32,
    maxRank: 8,
    totalCards: 32,
    stackRule: 'alternating',
    favorableDeal: true,
    verifySolvable: true,
    defaultAutoFoundation: true,
    allowAutoFoundation: true,
    allowHint: true
  },
  facile: {
    id: 'facile',
    name: 'Facile',
    fullName: 'Facile (52 cartes)',
    icon: '🔵',
    badge: '52 cartes · 4 cases',
    description: 'As et 2 placés en avant des colonnes, donne résoluble garantie et aides actives.',
    ranks: RANKS_52,
    maxRank: 13,
    totalCards: 52,
    stackRule: 'alternating',
    favorableDeal: true,
    verifySolvable: true,
    defaultAutoFoundation: true,
    allowAutoFoundation: true,
    allowHint: true
  },
  moyen: {
    id: 'moyen',
    name: 'Classique',
    fullName: 'Classique (52 cartes)',
    icon: '🟡',
    badge: '52 cartes · 4 cases',
    description: 'Le vrai FreeCell : 52 cartes aléatoires, 4 cases libres et alternance Rouge/Noir.',
    ranks: RANKS_52,
    maxRank: 13,
    totalCards: 52,
    stackRule: 'alternating',
    favorableDeal: false,
    verifySolvable: false,
    defaultAutoFoundation: true,
    allowAutoFoundation: true,
    allowHint: true
  },
  difficile: {
    id: 'difficile',
    name: 'Expert',
    fullName: "Expert (Baker's Game)",
    icon: '🔴',
    badge: '52 cartes · 4 cases',
    description: '4 cases libres, empilement à la même famille (♥ sur ♥), sans auto-montée ni indice.',
    ranks: RANKS_52,
    maxRank: 13,
    totalCards: 52,
    stackRule: 'sameSuit',
    favorableDeal: false,
    verifySolvable: false,
    defaultAutoFoundation: false,
    allowAutoFoundation: false,
    allowHint: false
  }
};

export const FREECELL_MODE_LIST = [
  FREECELL_MODES.zen,
  FREECELL_MODES.facile,
  FREECELL_MODES.moyen,
  FREECELL_MODES.difficile
];

export function getFreeCellMode(modeId) {
  return FREECELL_MODES[modeId] || FREECELL_MODES.moyen;
}

export function mapIntermissionDifficultyToMode(intermissionDifficulty) {
  switch (intermissionDifficulty) {
    case 'facile':
      return 'zen';
    case 'moyen':
      return 'facile';
    case 'difficile':
      return 'moyen';
    default:
      return 'zen';
  }
}

export function createEmptyFoundations() {
  return { '♥': 0, '♦': 0, '♣': 0, '♠': 0 };
}

export function createInitialBoard(modeId, cascadesOverride = null) {
  return {
    cascades: cascadesOverride
      ? cascadesOverride.map((col) => [...col])
      : dealCascades(modeId),
    freeCells: Array(FREE_CELL_COUNT).fill(null),
    foundations: createEmptyFoundations()
  };
}

/**
 * Distribue les cartes en 8 colonnes selon le mode choisi.
 * En mode favorable (Zen / Facile), les As et les 2 ne sont jamais enfouis au fond.
 */
export function dealCascades(modeId) {
  const mode = getFreeCellMode(modeId);
  const deck = createDeck({ ranks: mode.ranks, shouldShuffle: true });
  const cascades = Array.from({ length: CASCADE_COUNT }, () => []);

  if (!mode.favorableDeal) {
    let col = 0;
    while (deck.length > 0) {
      cascades[col].push(deck.pop());
      col = (col + 1) % CASCADE_COUNT;
    }
    return cascades;
  }

  // Séparer les cartes basses (As et 2) pour les placer près de la sortie des colonnes
  const lowCards = shuffleInPlace(deck.filter((c) => c.rankValue <= 2));
  const otherCards = shuffleInPlace(deck.filter((c) => c.rankValue > 2));

  // Nombre de cartes cible par colonne (4×7 + 4×6 pour 52 ; 8×4 pour 32)
  const colTargets = Array.from({ length: CASCADE_COUNT }, (_, idx) => {
    const base = Math.floor(mode.totalCards / CASCADE_COUNT);
    const extra = idx < (mode.totalCards % CASCADE_COUNT) ? 1 : 0;
    return base + extra;
  });

  // Répartir 1 carte basse dans les 2 dernières positions de chaque colonne (8 cartes basses exactement)
  const lowSlots = Array.from({ length: CASCADE_COUNT }, (_, idx) => {
    const len = colTargets[idx];
    const offsetFromEnd = Math.random() < 0.65 ? 1 : 2;
    return Math.max(0, len - offsetFromEnd);
  });

  for (let c = 0; c < CASCADE_COUNT; c++) {
    const targetLen = colTargets[c];
    const lowPos = lowSlots[c];
    for (let pos = 0; pos < targetLen; pos++) {
      if (pos === lowPos && lowCards.length > 0) {
        cascades[c].push(lowCards.pop());
      } else if (otherCards.length > 0) {
        cascades[c].push(otherCards.pop());
      } else if (lowCards.length > 0) {
        cascades[c].push(lowCards.pop());
      }
    }
  }

  return cascades;
}

export function canStackCards(movingCard, targetTailCard, stackRule = 'alternating') {
  if (!movingCard) return false;
  if (!targetTailCard) return true;
  if (targetTailCard.rankValue !== movingCard.rankValue + 1) return false;

  if (stackRule === 'sameSuit') {
    return movingCard.suit === targetTailCard.suit;
  }
  return movingCard.tone !== targetTailCard.tone;
}

export function canGoToFoundation(card, foundations) {
  if (!card || card.isJoker) return false;
  return (foundations[card.suit] || 0) === card.rankValue - 1;
}

export function isValidSequence(cards, stackRule = 'alternating') {
  if (!Array.isArray(cards) || cards.length === 0) return false;
  for (let i = 0; i < cards.length - 1; i++) {
    if (!canStackCards(cards[i + 1], cards[i], stackRule)) {
      return false;
    }
  }
  return true;
}

/**
 * Nombre maximal de cartes déplaçables d'un coup (formule standard FreeCell supermove).
 * Si destCascadeIdx pointe vers une colonne vide, cette colonne ne peut pas servir de colonne tampon.
 */
export function getMaxMovable(freeCells, cascades, destCascadeIdx = null) {
  let emptyFreeCells = 0;
  for (let i = 0; i < freeCells.length; i++) {
    if (freeCells[i] === null) emptyFreeCells++;
  }

  let usableEmptyCascades = 0;
  for (let i = 0; i < cascades.length; i++) {
    if (cascades[i].length === 0 && i !== destCascadeIdx) {
      usableEmptyCascades++;
    }
  }

  return (1 + emptyFreeCells) * Math.pow(2, usableEmptyCascades);
}

/**
 * Vérifie si un indice de carte dans une colonne peut être sélectionné (début d'une suite valide déplaçable).
 */
export function isSelectableInCascade(board, colIndex, cardIndex, modeId) {
  const mode = getFreeCellMode(modeId);
  const col = board.cascades[colIndex];
  if (!col || cardIndex < 0 || cardIndex >= col.length) return false;

  const seq = col.slice(cardIndex);
  if (!isValidSequence(seq, mode.stackRule)) return false;

  const maxMov = getMaxMovable(board.freeCells, board.cascades, null);
  return seq.length <= maxMov;
}

/**
 * Valide un déplacement depuis src vers dest.
 */
export function validateMove(board, src, dest, modeId) {
  const mode = getFreeCellMode(modeId);
  if (!src || !dest) return { valid: false, cards: [] };

  if (src.locType === dest.locType && src.index === dest.index) {
    return { valid: false, cards: [] };
  }

  let cards;
  if (src.locType === 'freecell') {
    const card = board.freeCells[src.index];
    if (!card) return { valid: false, cards: [] };
    cards = [card];
  } else if (src.locType === 'cascade') {
    const col = board.cascades[src.index];
    if (!col || col.length === 0) return { valid: false, cards: [] };
    const startIdx = src.cardIndex !== undefined ? src.cardIndex : col.length - 1;
    if (startIdx < 0 || startIdx >= col.length) return { valid: false, cards: [] };
    cards = col.slice(startIdx);
    if (!isValidSequence(cards, mode.stackRule)) {
      return { valid: false, cards: [] };
    }
  } else {
    return { valid: false, cards: [] };
  }

  if (dest.locType === 'freecell') {
    if (cards.length !== 1) return { valid: false, cards: [] };
    if (dest.index < 0 || dest.index >= board.freeCells.length) return { valid: false, cards: [] };
    if (board.freeCells[dest.index] !== null) return { valid: false, cards: [] };
    return { valid: true, cards };
  }

  if (dest.locType === 'foundation') {
    if (cards.length !== 1) return { valid: false, cards: [] };
    const suit = dest.index;
    if (cards[0].suit !== suit || !canGoToFoundation(cards[0], board.foundations)) {
      return { valid: false, cards: [] };
    }
    return { valid: true, cards };
  }

  if (dest.locType === 'cascade') {
    if (dest.index < 0 || dest.index >= board.cascades.length) return { valid: false, cards: [] };
    const maxMov = getMaxMovable(board.freeCells, board.cascades, dest.index);
    if (cards.length > maxMov) return { valid: false, cards: [] };

    const targetCol = board.cascades[dest.index];
    const targetTail = targetCol.length > 0 ? targetCol[targetCol.length - 1] : null;
    if (!canStackCards(cards[0], targetTail, mode.stackRule)) {
      return { valid: false, cards: [] };
    }
    return { valid: true, cards };
  }

  return { valid: false, cards: [] };
}

/**
 * Applique un coup de manière immuable.
 */
export function applyMove(board, src, dest, modeId) {
  const { valid, cards } = validateMove(board, src, dest, modeId);
  if (!valid) {
    return { moved: false, board, movedToFoundation: false };
  }

  const nextCascades = board.cascades.map((c) => [...c]);
  const nextFreeCells = [...board.freeCells];
  const nextFoundations = { ...board.foundations };

  if (src.locType === 'freecell') {
    nextFreeCells[src.index] = null;
  } else if (src.locType === 'cascade') {
    const startIdx = src.cardIndex !== undefined ? src.cardIndex : nextCascades[src.index].length - 1;
    nextCascades[src.index] = nextCascades[src.index].slice(0, startIdx);
  }

  if (dest.locType === 'freecell') {
    nextFreeCells[dest.index] = cards[0];
  } else if (dest.locType === 'foundation') {
    nextFoundations[dest.index] = cards[0].rankValue;
  } else if (dest.locType === 'cascade') {
    nextCascades[dest.index].push(...cards);
  }

  return {
    moved: true,
    board: {
      cascades: nextCascades,
      freeCells: nextFreeCells,
      foundations: nextFoundations
    },
    movedToFoundation: dest.locType === 'foundation'
  };
}

/**
 * Détermine si une carte peut monter automatiquement en fondation sans jamais bloquer une suite.
 */
export function isSafeAutoFoundation(card, foundations, stackRule = 'alternating') {
  if (stackRule === 'sameSuit') return false;
  if (!canGoToFoundation(card, foundations)) return false;
  if (card.rankValue <= 2) return true;

  const oppositeSuits = card.tone === 'red' ? ['♣', '♠'] : ['♥', '♦'];
  return oppositeSuits.every((suit) => (foundations[suit] || 0) >= card.rankValue - 1);
}

/**
 * Trouve un coup sûr d'auto-montée vers une fondation, ou null.
 */
export function findSafeAutoFoundationMove(board, modeId) {
  const mode = getFreeCellMode(modeId);
  if (!mode.allowAutoFoundation) return null;

  for (let i = 0; i < board.freeCells.length; i++) {
    const card = board.freeCells[i];
    if (card && isSafeAutoFoundation(card, board.foundations, mode.stackRule)) {
      return {
        src: { locType: 'freecell', index: i },
        dest: { locType: 'foundation', index: card.suit }
      };
    }
  }

  for (let c = 0; c < board.cascades.length; c++) {
    const col = board.cascades[c];
    if (col.length === 0) continue;
    const tail = col[col.length - 1];
    if (isSafeAutoFoundation(tail, board.foundations, mode.stackRule)) {
      return {
        src: { locType: 'cascade', index: c, cardIndex: col.length - 1 },
        dest: { locType: 'foundation', index: tail.suit }
      };
    }
  }

  return null;
}

export function getFoundationTotal(foundations) {
  return SUITS.reduce((sum, s) => sum + (foundations[s.id] || 0), 0);
}

export function isGameWon(foundations, modeId) {
  const mode = getFreeCellMode(modeId);
  return SUITS.every((s) => (foundations[s.id] || 0) === mode.maxRank);
}

/**
 * Trouve la meilleure destination pour un double-clic / double-tap sur une carte terminale.
 */
export function findQuickMoveForCard(board, src, modeId) {
  const card = src.locType === 'freecell'
    ? board.freeCells[src.index]
    : board.cascades[src.index]?.[src.cardIndex ?? (board.cascades[src.index].length - 1)];

  if (!card) return null;

  const isSingleCard = src.locType === 'freecell' ||
    (src.cardIndex === undefined || src.cardIndex === board.cascades[src.index].length - 1);

  // 1. Fondation
  if (isSingleCard && canGoToFoundation(card, board.foundations)) {
    return { locType: 'foundation', index: card.suit };
  }

  // 2. Colonne non vide compatible
  for (let c = 0; c < board.cascades.length; c++) {
    if (board.cascades[c].length === 0) continue;
    if (validateMove(board, src, { locType: 'cascade', index: c }, modeId).valid) {
      return { locType: 'cascade', index: c };
    }
  }

  // 3. Colonne vide
  for (let c = 0; c < board.cascades.length; c++) {
    if (board.cascades[c].length !== 0) continue;
    if (validateMove(board, src, { locType: 'cascade', index: c }, modeId).valid) {
      return { locType: 'cascade', index: c };
    }
  }

  // 4. Case libre vide (carte unique seulement)
  if (isSingleCard && src.locType !== 'freecell') {
    for (let i = 0; i < board.freeCells.length; i++) {
      if (board.freeCells[i] === null) {
        return { locType: 'freecell', index: i };
      }
    }
  }

  return null;
}

/**
 * Propose un coup productif pour le bouton Indice (hors mode Expert).
 */
export function findHintMove(board, modeId) {
  const mode = getFreeCellMode(modeId);
  if (!mode.allowHint) return null;

  // 1. Toute montée en fondation
  for (let i = 0; i < board.freeCells.length; i++) {
    const card = board.freeCells[i];
    if (card && canGoToFoundation(card, board.foundations)) {
      return {
        src: { locType: 'freecell', index: i },
        dest: { locType: 'foundation', index: card.suit }
      };
    }
  }
  for (let c = 0; c < board.cascades.length; c++) {
    const col = board.cascades[c];
    if (col.length === 0) continue;
    const tail = col[col.length - 1];
    if (canGoToFoundation(tail, board.foundations)) {
      return {
        src: { locType: 'cascade', index: c, cardIndex: col.length - 1 },
        dest: { locType: 'foundation', index: tail.suit }
      };
    }
  }

  // 2. Descendre une carte d'une case libre vers une colonne non vide
  for (let i = 0; i < board.freeCells.length; i++) {
    if (!board.freeCells[i]) continue;
    for (let c = 0; c < board.cascades.length; c++) {
      if (board.cascades[c].length === 0) continue;
      const src = { locType: 'freecell', index: i };
      const dest = { locType: 'cascade', index: c };
      if (validateMove(board, src, dest, modeId).valid) {
        return { src, dest };
      }
    }
  }

  // 3. Déplacer une suite ou carte d'une colonne vers une colonne non vide (en découvrant une nouvelle carte ou libérant une colonne)
  for (let c = 0; c < board.cascades.length; c++) {
    const col = board.cascades[c];
    if (col.length === 0) continue;
    // Remonter jusqu'au début de la suite ordonnée en queue de colonne
    let seqStart = col.length - 1;
    while (seqStart > 0 && canStackCards(col[seqStart], col[seqStart - 1], mode.stackRule)) {
      seqStart--;
    }

    for (let startIdx = seqStart; startIdx < col.length; startIdx++) {
      // Éviter de casser une suite déjà collée si on ne fait que déplacer vers une carte équivalente
      if (startIdx > seqStart) continue;
      const src = { locType: 'cascade', index: c, cardIndex: startIdx };
      for (let destC = 0; destC < board.cascades.length; destC++) {
        if (destC === c || board.cascades[destC].length === 0) continue;
        const dest = { locType: 'cascade', index: destC };
        if (validateMove(board, src, dest, modeId).valid) {
          return { src, dest };
        }
      }
    }
  }

  // 4. Placer une suite (qui ne démarre pas déjà à l'index 0) dans une colonne vide
  const emptyColIdx = board.cascades.findIndex((col) => col.length === 0);
  if (emptyColIdx !== -1) {
    for (let c = 0; c < board.cascades.length; c++) {
      const col = board.cascades[c];
      if (col.length <= 1) continue;
      let seqStart = col.length - 1;
      while (seqStart > 0 && canStackCards(col[seqStart], col[seqStart - 1], mode.stackRule)) {
        seqStart--;
      }
      if (seqStart > 0) {
        const src = { locType: 'cascade', index: c, cardIndex: seqStart };
        const dest = { locType: 'cascade', index: emptyColIdx };
        if (validateMove(board, src, dest, modeId).valid) {
          return { src, dest };
        }
      }
    }
    // Ou vider une case libre vers une colonne vide
    for (let i = 0; i < board.freeCells.length; i++) {
      if (board.freeCells[i]) {
        return {
          src: { locType: 'freecell', index: i },
          dest: { locType: 'cascade', index: emptyColIdx }
        };
      }
    }
  }

  // 5. Garer une carte en case libre (en privilégiant la colonne qui bloque la plus petite carte)
  const emptyFreeIdx = board.freeCells.findIndex((c) => c === null);
  if (emptyFreeIdx !== -1) {
    let bestCol = -1;
    let bestScore = -Infinity;
    for (let c = 0; c < board.cascades.length; c++) {
      const col = board.cascades[c];
      if (col.length <= 1) continue;
      const underneath = col[col.length - 2];
      const nextNeeded = (board.foundations[underneath.suit] || 0) + 1;
      const score = underneath.rankValue === nextNeeded ? 100 : (14 - underneath.rankValue);
      if (score > bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }
    if (bestCol !== -1) {
      return {
        src: { locType: 'cascade', index: bestCol, cardIndex: board.cascades[bestCol].length - 1 },
        dest: { locType: 'freecell', index: emptyFreeIdx }
      };
    }
  }

  return null;
}
