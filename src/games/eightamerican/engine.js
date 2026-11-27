import { createDeck, getCardAriaLabel, getSuitLabelFr, RANKS_52, SUITS } from '../../utils/cards.js';
import { randomChoice, shuffleInPlace } from '../../utils/commonUtils.js';

export const AI_PROFILES = [
  { id: 'ai-1', name: 'Luna', avatar: '🦊' },
  { id: 'ai-2', name: 'Orion', avatar: '🦉' },
  { id: 'ai-3', name: 'Sola', avatar: '🐢' }
];

export const NEUTRAL_START_RANKS = new Set(['3', '4', '5', '6', '7', '9', 'Q', 'K']);

export const DIFFICULTY_INFO = {
  facile: {
    id: 'facile',
    name: 'Facile',
    icon: '🟢',
    description: 'Cartes jouables surlignées, bouton Indice actif et IA détendue.',
    highlightPlayable: true,
    allowHint: true
  },
  moyen: {
    id: 'moyen',
    name: 'Classique',
    icon: '🟡',
    description: 'Cartes jouables signalées, IA équilibrée qui privilégie sa couleur forte.',
    highlightPlayable: true,
    allowHint: true
  },
  difficile: {
    id: 'difficile',
    name: 'Stratège',
    icon: '🔴',
    description: 'Sans aide visuelle ni indice ; IA tactique qui protège ses 8 et Jokers.',
    highlightPlayable: false,
    allowHint: false
  }
};

export function stepPlayerIndex(currentIdx, steps, playerCount) {
  return ((currentIdx + steps) % playerCount + playerCount) % playerCount;
}

export function getCardPoints(card) {
  if (!card) return 0;
  if (card.isJoker || card.rankLabel === 'JOKER') return 50;
  if (card.rankLabel === '8') return 50;
  if (['A', '2', '10', 'J'].includes(card.rankLabel)) return 20;
  if (['Q', 'K'].includes(card.rankLabel)) return 10;
  return card.rankValue || 0;
}

export function computeHandPoints(hand) {
  return hand.reduce((sum, card) => sum + getCardPoints(card), 0);
}

export function computeRoundPoints(players, winnerIdx) {
  return players.reduce((sum, p, idx) => {
    if (idx === winnerIdx) return sum;
    return sum + computeHandPoints(p.hand);
  }, 0);
}

/**
 * Initialise une manche de 8 Américain.
 */
export function createRoundState({
  playerCount = 2,
  cardsPerPlayer = 8,
  jokerEnabled = false,
  startingPlayerIdx = 0,
  humanName = 'Vous'
} = {}) {
  const safeCount = Math.min(4, Math.max(2, Number(playerCount) || 2));
  const jokers = jokerEnabled ? 1 : 0;
  const deck = createDeck({ ranks: RANKS_52, jokers, shouldShuffle: true });

  const players = [
    { id: 'human', name: humanName, avatar: '🧑', isHuman: true, hand: [] }
  ];

  for (let i = 0; i < safeCount - 1; i++) {
    const profile = AI_PROFILES[i];
    players.push({
      id: profile.id,
      name: profile.name,
      avatar: profile.avatar,
      isHuman: false,
      hand: []
    });
  }

  // Distribution initiale
  for (let c = 0; c < cardsPerPlayer; c++) {
    for (let p = 0; p < safeCount; p++) {
      const card = deck.pop();
      if (card) players[p].hand.push(card);
    }
  }

  // Retourner une carte de départ neutre (3,4,5,6,7,9,Q,K)
  const skipped = [];
  let startCard = null;
  while (deck.length > 0) {
    const candidate = deck.pop();
    if (!candidate.isJoker && NEUTRAL_START_RANKS.has(candidate.rankLabel)) {
      startCard = candidate;
      break;
    }
    skipped.push(candidate);
  }

  if (skipped.length > 0) {
    deck.push(...skipped);
    shuffleInPlace(deck);
  }

  if (!startCard) {
    // Repli de sécurité absolu (ne devrait jamais arriver avec 52 cartes)
    startCard = deck.pop();
  }

  const startIdx = stepPlayerIndex(startingPlayerIdx, 0, safeCount);
  const starter = players[startIdx];

  return {
    players,
    drawPile: deck,
    discardPile: [startCard],
    activeSuit: startCard.suit || '♥',
    direction: 1,
    currentIdx: startIdx,
    pending: { kind: null, count: 0 },
    phase: 'play', // 'play' | 'chooseSuit' | 'over'
    suitChooserIdx: null,
    hasDrawnThisTurn: false,
    lastDrawnCardId: null,
    consecutiveEmptyPasses: 0,
    winnerIdx: null,
    roundPoints: 0,
    jokerEnabled: Boolean(jokerEnabled),
    totalDeckCards: 52 + jokers,
    log: `${starter.isHuman ? 'À votre tour !' : `${starter.name} commence.`} Carte de départ : ${getCardAriaLabel(startCard)}.`
  };
}

export function getTopDiscard(state) {
  return state.discardPile[state.discardPile.length - 1] || null;
}

/**
 * Vérifie si une carte donnée peut être posée dans l'état actuel.
 * Règles exactes :
 * - Sous attaque As (+1 cumulable) : uniquement un As (toute couleur) ou un Joker.
 * - Sous attaque 2 (+2 cumulable) : uniquement un 2 (toute couleur) ou un Joker.
 * - Hors attaque : 8 ou Joker (toujours), ou même couleur que activeSuit, ou même valeur que le dessus de défausse.
 */
export function isCardPlayable(card, state) {
  if (!card || state.phase !== 'play') return false;

  if (state.pending.count > 0 && state.pending.kind) {
    if (card.isJoker) return true;
    return card.rankLabel === state.pending.kind;
  }

  if (card.isJoker || card.rankLabel === '8') return true;
  if (card.suit === state.activeSuit) return true;

  const top = getTopDiscard(state);
  if (top && !top.isJoker && card.rankLabel === top.rankLabel) {
    return true;
  }

  return false;
}

export function getPlayableCards(state, playerIdx = state.currentIdx) {
  const player = state.players[playerIdx];
  if (!player || state.phase !== 'play' || playerIdx !== state.currentIdx) return [];
  return player.hand.filter((card) => isCardPlayable(card, state));
}

function drawFromPiles(drawPile, discardPile, count) {
  const nextDraw = [...drawPile];
  let nextDiscard = [...discardPile];
  const drawn = [];

  for (let i = 0; i < count; i++) {
    if (nextDraw.length === 0) {
      if (nextDiscard.length <= 1) {
        break;
      }
      const top = nextDiscard[nextDiscard.length - 1];
      const recycled = shuffleInPlace(nextDiscard.slice(0, -1));
      nextDraw.push(...recycled);
      nextDiscard = [top];
    }
    const card = nextDraw.pop();
    if (card) drawn.push(card);
  }

  return { drawn, drawPile: nextDraw, discardPile: nextDiscard };
}

/**
 * Joue une carte depuis la main de playerIdx.
 */
export function applyPlay(state, playerIdx, cardId) {
  if (state.phase !== 'play' || state.currentIdx !== playerIdx) {
    return { ok: false, state };
  }

  const player = state.players[playerIdx];
  const cardIndex = player.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) return { ok: false, state };

  const card = player.hand[cardIndex];
  if (!isCardPlayable(card, state)) {
    return { ok: false, state };
  }

  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIdx
      ? { ...p, hand: p.hand.filter((c) => c.id !== cardId) }
      : { ...p, hand: [...p.hand] }
  );
  const nextDiscard = [...state.discardPile, card];
  const n = nextPlayers.length;
  const actorLabel = player.isHuman ? 'Vous posez' : `${player.name} pose`;

  // Victoire immédiate dès que la main est vide
  if (nextPlayers[playerIdx].hand.length === 0) {
    const roundPoints = computeRoundPoints(nextPlayers, playerIdx);
    return {
      ok: true,
      effect: 'win',
      state: {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscard,
        activeSuit: card.suit || state.activeSuit,
        pending: { kind: null, count: 0 },
        phase: 'over',
        suitChooserIdx: null,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        winnerIdx: playerIdx,
        roundPoints,
        log: player.isHuman
          ? `Bravo ! Vous videz votre main avec ${getCardAriaLabel(card)} !`
          : `${player.name} vide sa main avec ${getCardAriaLabel(card)}.`
      }
    };
  }

  // Joker (pare attaque As/2 et choisit couleur, sinon simule un 8)
  if (card.isJoker) {
    const countered = state.pending.count > 0;
    const msg = countered
      ? `${actorLabel} le Joker : pénalité +${state.pending.count} annulée ! Choisissez la couleur.`
      : `${actorLabel} le Joker (effet 8) : choisissez la couleur.`;

    return {
      ok: true,
      effect: countered ? 'joker_counter' : 'wild',
      state: {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscard,
        pending: { kind: null, count: 0 },
        phase: 'chooseSuit',
        suitChooserIdx: playerIdx,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        log: msg
      }
    };
  }

  // 8 : Joker classique -> choix de couleur
  if (card.rankLabel === '8') {
    return {
      ok: true,
      effect: 'wild',
      state: {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscard,
        activeSuit: card.suit,
        phase: 'chooseSuit',
        suitChooserIdx: playerIdx,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        log: `${actorLabel} un 8 — choix de la nouvelle couleur.`
      }
    };
  }

  // As : +1 cumulable
  if (card.rankLabel === 'A') {
    const nextCount = state.pending.kind === 'A' ? state.pending.count + 1 : 1;
    const nextIdx = stepPlayerIndex(playerIdx, state.direction, n);
    return {
      ok: true,
      effect: 'attack',
      state: {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscard,
        activeSuit: card.suit,
        currentIdx: nextIdx,
        pending: { kind: 'A', count: nextCount },
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        log: `${actorLabel} ${getCardAriaLabel(card)} — pénalité +${nextCount} carte${nextCount > 1 ? 's' : ''} !`
      }
    };
  }

  // 2 : +2 cumulable
  if (card.rankLabel === '2') {
    const nextCount = state.pending.kind === '2' ? state.pending.count + 2 : 2;
    const nextIdx = stepPlayerIndex(playerIdx, state.direction, n);
    return {
      ok: true,
      effect: 'attack',
      state: {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscard,
        activeSuit: card.suit,
        currentIdx: nextIdx,
        pending: { kind: '2', count: nextCount },
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        log: `${actorLabel} ${getCardAriaLabel(card)} — pénalité +${nextCount} cartes !`
      }
    };
  }

  // Valet : saute le tour du joueur suivant (en duel, le joueur actuel rejoue)
  if (card.rankLabel === 'J') {
    const skippedIdx = stepPlayerIndex(playerIdx, state.direction, n);
    const nextIdx = stepPlayerIndex(playerIdx, state.direction * 2, n);
    const skippedPlayer = nextPlayers[skippedIdx];
    const skipMsg = n === 2
      ? `${actorLabel} ${getCardAriaLabel(card)} — ${skippedPlayer.isHuman ? 'vous passez votre tour' : `${skippedPlayer.name} passe son tour`}, ${player.isHuman ? 'vous rejouez !' : `${player.name} rejoue !`}`
      : `${actorLabel} ${getCardAriaLabel(card)} — ${skippedPlayer.isHuman ? 'vous sautez votre tour !' : `${skippedPlayer.name} saute son tour !`}`;

    return {
      ok: true,
      effect: 'skip',
      state: {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscard,
        activeSuit: card.suit,
        currentIdx: nextIdx,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        log: skipMsg
      }
    };
  }

  // 10 : inverse le sens (en duel, effet visuel uniquement, le tour passe à l'adversaire)
  if (card.rankLabel === '10') {
    const nextDirection = -state.direction;
    const nextIdx = stepPlayerIndex(playerIdx, nextDirection, n);
    return {
      ok: true,
      effect: 'reverse',
      state: {
        ...state,
        players: nextPlayers,
        discardPile: nextDiscard,
        activeSuit: card.suit,
        direction: nextDirection,
        currentIdx: nextIdx,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        log: `${actorLabel} ${getCardAriaLabel(card)} — changement de sens (${nextDirection === 1 ? '↻' : '↺'}) !`
      }
    };
  }

  // Cartes neutres (y compris le 7 qui ne fait rien)
  const nextIdx = stepPlayerIndex(playerIdx, state.direction, n);
  return {
    ok: true,
    effect: 'normal',
    state: {
      ...state,
      players: nextPlayers,
      discardPile: nextDiscard,
      activeSuit: card.suit,
      currentIdx: nextIdx,
      hasDrawnThisTurn: false,
      lastDrawnCardId: null,
      consecutiveEmptyPasses: 0,
      log: `${actorLabel} ${getCardAriaLabel(card)}.`
    }
  };
}

/**
 * Valide le choix de couleur après un 8 ou un Joker.
 */
export function applyChooseSuit(state, suitId) {
  if (state.phase !== 'chooseSuit') return { ok: false, state };
  const validSuit = SUITS.find((s) => s.id === suitId);
  if (!validSuit) return { ok: false, state };

  const chooserIdx = state.suitChooserIdx ?? state.currentIdx;
  const chooser = state.players[chooserIdx];
  const nextIdx = stepPlayerIndex(chooserIdx, state.direction, state.players.length);

  return {
    ok: true,
    state: {
      ...state,
      activeSuit: validSuit.id,
      phase: 'play',
      suitChooserIdx: null,
      currentIdx: nextIdx,
      log: `${chooser.isHuman ? 'Vous demandez' : `${chooser.name} demande`} ${validSuit.id} ${getSuitLabelFr(validSuit.id)}.`
    }
  };
}

/**
 * Pioche (pénalité d'attaque complète, ou 1 carte sur un tour normal).
 */
export function applyDraw(state, playerIdx) {
  if (state.phase !== 'play' || state.currentIdx !== playerIdx) {
    return { ok: false, state };
  }

  const player = state.players[playerIdx];
  const n = state.players.length;
  const actorVerb = player.isHuman ? 'Vous piochez' : `${player.name} pioche`;

  // Cas 1 : subir une attaque cumulée (As ou 2)
  if (state.pending.count > 0) {
    const countToDraw = state.pending.count;
    const { drawn, drawPile, discardPile } = drawFromPiles(state.drawPile, state.discardPile, countToDraw);
    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIdx ? { ...p, hand: [...p.hand, ...drawn] } : { ...p, hand: [...p.hand] }
    );
    const nextIdx = stepPlayerIndex(playerIdx, state.direction, n);

    return {
      ok: true,
      drawnCount: drawn.length,
      state: {
        ...state,
        players: nextPlayers,
        drawPile,
        discardPile,
        pending: { kind: null, count: 0 },
        currentIdx: nextIdx,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: drawn.length === 0 ? state.consecutiveEmptyPasses + 1 : 0,
        log: drawn.length > 0
          ? `${actorVerb} ${drawn.length} carte${drawn.length > 1 ? 's' : ''} (pénalité) et passe son tour.`
          : `Pioche épuisée — pénalité annulée, tour suivant.`
      }
    };
  }

  // Cas 2 : tour normal (1 seule pioche par tour)
  if (state.hasDrawnThisTurn) {
    return { ok: false, state };
  }

  const { drawn, drawPile, discardPile } = drawFromPiles(state.drawPile, state.discardPile, 1);

  // Si aucune carte disponible du tout, passer le tour avec garde-fou anti-blocage
  if (drawn.length === 0) {
    const nextPasses = state.consecutiveEmptyPasses + 1;
    if (nextPasses >= n) {
      let bestIdx = 0;
      let bestPoints = Infinity;
      state.players.forEach((p, idx) => {
        const pts = computeHandPoints(p.hand);
        if (pts < bestPoints) {
          bestPoints = pts;
          bestIdx = idx;
        }
      });
      const roundPoints = computeRoundPoints(state.players, bestIdx);
      return {
        ok: true,
        drawnCount: 0,
        state: {
          ...state,
          phase: 'over',
          winnerIdx: bestIdx,
          roundPoints,
          consecutiveEmptyPasses: nextPasses,
          log: `Pioche épuisée : ${state.players[bestIdx].name} remporte la manche aux points.`
        }
      };
    }

    const nextIdx = stepPlayerIndex(playerIdx, state.direction, n);
    return {
      ok: true,
      drawnCount: 0,
      state: {
        ...state,
        currentIdx: nextIdx,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: nextPasses,
        log: `Pioche vide — ${player.isHuman ? 'vous passez votre tour.' : `${player.name} passe son tour.`}`
      }
    };
  }

  const drawnCard = drawn[0];
  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIdx ? { ...p, hand: [...p.hand, drawnCard] } : { ...p, hand: [...p.hand] }
  );

  const canPlayDrawn = isCardPlayable(drawnCard, state);

  if (canPlayDrawn) {
    return {
      ok: true,
      drawnCount: 1,
      canPlayDrawn: true,
      state: {
        ...state,
        players: nextPlayers,
        drawPile,
        discardPile,
        hasDrawnThisTurn: true,
        lastDrawnCardId: drawnCard.id,
        consecutiveEmptyPasses: 0,
        log: player.isHuman
          ? `Vous piochez ${getCardAriaLabel(drawnCard)} — jouable maintenant ou passez le tour.`
          : `${player.name} pioche 1 carte.`
      }
    };
  }

  const nextIdx = stepPlayerIndex(playerIdx, state.direction, n);
  return {
    ok: true,
    drawnCount: 1,
    canPlayDrawn: false,
    state: {
      ...state,
      players: nextPlayers,
      drawPile,
      discardPile,
      currentIdx: nextIdx,
      hasDrawnThisTurn: false,
      lastDrawnCardId: null,
      consecutiveEmptyPasses: 0,
      log: player.isHuman
        ? `Vous piochez ${getCardAriaLabel(drawnCard)} — tour suivant.`
        : `${player.name} pioche 1 carte et passe.`
    }
  };
}

/**
 * Permet au joueur de passer son tour après avoir pioché une carte jouable qu'il préfère garder.
 */
export function applyPassAfterDraw(state, playerIdx) {
  if (state.phase !== 'play' || state.currentIdx !== playerIdx || !state.hasDrawnThisTurn) {
    return { ok: false, state };
  }
  const player = state.players[playerIdx];
  const nextIdx = stepPlayerIndex(playerIdx, state.direction, state.players.length);

  return {
    ok: true,
    state: {
      ...state,
      currentIdx: nextIdx,
      hasDrawnThisTurn: false,
      lastDrawnCardId: null,
      log: player.isHuman ? 'Vous passez votre tour.' : `${player.name} passe son tour.`
    }
  };
}

function getMajoritySuit(hand) {
  const counts = { '♥': 0, '♦': 0, '♣': 0, '♠': 0 };
  for (const card of hand) {
    if (card.suit && card.rankLabel !== '8' && !card.isJoker) {
      counts[card.suit] = (counts[card.suit] || 0) + 1;
    }
  }
  let bestSuit = SUITS[0].id;
  let bestCount = -1;
  for (const s of SUITS) {
    if (counts[s.id] > bestCount) {
      bestCount = counts[s.id];
      bestSuit = s.id;
    }
  }
  return bestSuit;
}

/**
 * Choisit l'action d'un joueur IA (ou un conseil pour le joueur humain).
 */
export function chooseAiAction(state, difficulty = 'moyen') {
  const playerIdx = state.phase === 'chooseSuit'
    ? (state.suitChooserIdx ?? state.currentIdx)
    : state.currentIdx;
  const player = state.players[playerIdx];
  if (!player) return { type: 'draw' };

  if (state.phase === 'chooseSuit') {
    if (difficulty === 'facile') {
      return { type: 'chooseSuit', suit: randomChoice(SUITS).id };
    }
    return { type: 'chooseSuit', suit: getMajoritySuit(player.hand) };
  }

  const playable = getPlayableCards(state, playerIdx);

  if (playable.length === 0) {
    return state.hasDrawnThisTurn ? { type: 'pass' } : { type: 'draw' };
  }

  // Difficulté Facile : jeu détendu et aléatoire
  if (difficulty === 'facile') {
    if (state.pending.count > 0 && Math.random() < 0.35) {
      return { type: 'draw' };
    }
    const chosen = randomChoice(playable);
    return { type: 'play', cardId: chosen.id };
  }

  // Sous attaque : contrer en priorité avec même valeur (As/2), sinon Joker
  if (state.pending.count > 0) {
    const nonJoker = playable.filter((c) => !c.isJoker);
    if (nonJoker.length > 0) {
      return { type: 'play', cardId: nonJoker[0].id };
    }
    return { type: 'play', cardId: playable[0].id };
  }

  const nonWilds = playable.filter((c) => c.rankLabel !== '8' && !c.isJoker);
  const eights = playable.filter((c) => c.rankLabel === '8');
  const jokers = playable.filter((c) => c.isJoker);

  if (nonWilds.length > 0) {
    const nextIdx = stepPlayerIndex(playerIdx, state.direction, state.players.length);
    const nextHandSize = state.players[nextIdx]?.hand.length ?? 8;
    const majoritySuit = getMajoritySuit(player.hand);

    const scored = nonWilds.map((card) => {
      let score = getCardPoints(card);
      if (card.suit === majoritySuit) score += 6;

      if (difficulty === 'difficile') {
        if (nextHandSize <= 2) {
          if (card.rankLabel === '2') score += 35;
          if (card.rankLabel === 'A') score += 28;
          if (card.rankLabel === 'J') score += 24;
          if (card.rankLabel === '10' && state.players.length > 2) score += 18;
        }
        // Si c'est la dernière carte, gagner immédiatement
        if (player.hand.length === 1) score += 100;
      }
      return { card, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return { type: 'play', cardId: scored[0].card.id };
  }

  // S'il ne reste que des 8 et/ou Joker : jouer le 8 avant le Joker (garder le Joker en défense)
  if (eights.length > 0) {
    return { type: 'play', cardId: eights[0].id };
  }

  return { type: 'play', cardId: jokers[0].id };
}
