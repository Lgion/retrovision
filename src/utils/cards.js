import { shuffleInPlace } from './commonUtils.js';

export const SUITS = [
  { id: '♥', key: 'hearts', tone: 'red', labelFr: 'Cœur' },
  { id: '♦', key: 'diamonds', tone: 'red', labelFr: 'Carreau' },
  { id: '♣', key: 'clubs', tone: 'black', labelFr: 'Trèfle' },
  { id: '♠', key: 'spades', tone: 'black', labelFr: 'Pique' }
];

export const SUIT_BY_ID = Object.fromEntries(SUITS.map((s) => [s.id, s]));

export const RANKS_52 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const RANKS_32 = ['A', '2', '3', '4', '5', '6', '7', '8'];

export const RANK_LABELS_FR = {
  A: 'As',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  J: 'Valet',
  Q: 'Dame',
  K: 'Roi',
  JOKER: 'Joker'
};

/**
 * Retourne un libellé accessible en français pour une carte.
 * @param {Object|null} card
 * @returns {string}
 */
export function getCardAriaLabel(card) {
  if (!card) return 'Emplacement vide';
  if (card.isJoker || card.rankLabel === 'JOKER') return 'Joker';
  const rankFr = RANK_LABELS_FR[card.rankLabel] || card.rankLabel;
  const suitFr = SUIT_BY_ID[card.suit]?.labelFr || '';
  return suitFr ? `${rankFr} de ${suitFr}` : rankFr;
}

/**
 * Retourne le nom français d'une couleur/famille de carte.
 * @param {string} suitId
 * @returns {string}
 */
export function getSuitLabelFr(suitId) {
  return SUIT_BY_ID[suitId]?.labelFr || '';
}

/**
 * Crée un paquet de cartes (32, 52, ou 52 + Jokers), mélangé par défaut.
 * @param {Object} [options]
 * @param {string[]} [options.ranks]
 * @param {number} [options.jokers]
 * @param {boolean} [options.shouldShuffle]
 * @returns {Array<Object>}
 */
export function createDeck({ ranks = RANKS_52, jokers = 0, shouldShuffle = true } = {}) {
  const deck = [];

  for (const suit of SUITS) {
    for (let i = 0; i < ranks.length; i++) {
      const rankLabel = ranks[i];
      deck.push({
        id: `${rankLabel}${suit.id}`,
        suit: suit.id,
        suitKey: suit.key,
        tone: suit.tone,
        rankLabel,
        rankValue: i + 1,
        isJoker: false
      });
    }
  }

  for (let j = 1; j <= jokers; j++) {
    deck.push({
      id: `JOKER-${j}`,
      suit: null,
      suitKey: 'joker',
      tone: 'joker',
      rankLabel: 'JOKER',
      rankValue: 0,
      isJoker: true
    });
  }

  return shouldShuffle ? shuffleInPlace(deck) : deck;
}

/**
 * Coordonnées en pourcentage des symboles centraux d'une carte (A à 10).
 * @param {string} rankLabel
 * @returns {Array<{ x: number, y: number, inverted: boolean }>}
 */
export function getPipPositions(rankLabel) {
  let coords = [];
  if (rankLabel === 'A') {
    coords = [{ x: 50, y: 50 }];
  } else {
    const val = parseInt(rankLabel, 10);
    if (val === 2) {
      coords = [
        { x: 50, y: 22 },
        { x: 50, y: 78 }
      ];
    } else if (val === 3) {
      coords = [
        { x: 50, y: 22 },
        { x: 50, y: 50 },
        { x: 50, y: 78 }
      ];
    } else if (val === 4) {
      coords = [
        { x: 32, y: 22 }, { x: 68, y: 22 },
        { x: 32, y: 78 }, { x: 68, y: 78 }
      ];
    } else if (val === 5) {
      coords = [
        { x: 32, y: 22 }, { x: 68, y: 22 },
        { x: 50, y: 50 },
        { x: 32, y: 78 }, { x: 68, y: 78 }
      ];
    } else if (val === 6) {
      coords = [
        { x: 32, y: 22 }, { x: 68, y: 22 },
        { x: 32, y: 50 }, { x: 68, y: 50 },
        { x: 32, y: 78 }, { x: 68, y: 78 }
      ];
    } else if (val === 7) {
      coords = [
        { x: 32, y: 22 }, { x: 68, y: 22 },
        { x: 50, y: 36 },
        { x: 32, y: 50 }, { x: 68, y: 50 },
        { x: 32, y: 78 }, { x: 68, y: 78 }
      ];
    } else if (val === 8) {
      coords = [
        { x: 32, y: 22 }, { x: 68, y: 22 },
        { x: 50, y: 36 },
        { x: 32, y: 50 }, { x: 68, y: 50 },
        { x: 50, y: 64 },
        { x: 32, y: 78 }, { x: 68, y: 78 }
      ];
    } else if (val === 9) {
      coords = [
        { x: 32, y: 20 }, { x: 68, y: 20 },
        { x: 32, y: 40 }, { x: 68, y: 40 },
        { x: 50, y: 50 },
        { x: 32, y: 60 }, { x: 68, y: 60 },
        { x: 32, y: 80 }, { x: 68, y: 80 }
      ];
    } else if (val === 10) {
      coords = [
        { x: 32, y: 20 }, { x: 68, y: 20 },
        { x: 50, y: 31 },
        { x: 32, y: 40 }, { x: 68, y: 40 },
        { x: 32, y: 60 }, { x: 68, y: 60 },
        { x: 50, y: 69 },
        { x: 32, y: 80 }, { x: 68, y: 80 }
      ];
    }
  }

  return coords.map((pos) => ({
    ...pos,
    inverted: pos.y > 50
  }));
}
