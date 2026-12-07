import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { sound } from '../utils/sound';
import { haptic } from '../utils/haptics';
import { getGameConfig, updateGameConfig } from '../utils/config';
import {
  isRandomThemeEnabled,
  setRandomThemeEnabled,
  pickRandomTheme
} from '../utils/themeManager';
import { useRandomTheme } from '../hooks/useRandomTheme';
import { useConfirm } from '../components/ConfirmContext';
import { SUITS, SUIT_BY_ID, getSuitLabelFr } from '../utils/cards';
import PlayingCard, { SuitIcon } from '../components/PlayingCard';
import GameIntro from '../components/GameIntro';
import GameHeader from '../components/GameHeader';
import IntermissionHeader from '../components/IntermissionHeader';
import GameVictoryOverlay from '../components/GameVictoryOverlay';
import EightAmericanCollection from './EightAmericanCollection';
import {
  CARD_COUNT_OPTIONS,
  DIFFICULTY_INFO,
  applyChooseSuit,
  applyDraw,
  applyPlay,
  chooseAiAction,
  createRoundState,
  getDefaultCardsForDifficulty,
  getPlayableCards,
  getTopDiscard,
  sortHand
} from './eightamerican/engine';
import './EightAmerican.css';

const VALID_THEMES = new Set(['classic', 'midnight', 'royal', 'wood']);
const MATCH_TARGET_SCORE = 100;

export default function EightAmerican({
  onBack,
  onScoreSave,
  onLaunchIntermission,
  isIntermission = false,
  intermissionDifficulty = 'facile',
  onIntermissionComplete,
  onIntermissionRequest,
  replaySameIntermission,
  onToggleReplaySameIntermission,
  upcomingIntermission,
  onSelectUpcomingIntermission,
  onShuffleUpcomingIntermission,
  intermissionConfig,
  intermissionGames,
  skipIntro = false
}) {
  const confirm = useConfirm();
  const randomThemeActive = useRandomTheme('eightamerican');
  const suitDialogRef = useRef(null);

  const [showIntro, setShowIntro] = useState(!skipIntro && !isIntermission);
  const [showCollection, setShowCollection] = useState(false);
  const [screen, setScreen] = useState(isIntermission ? 'playing' : 'menu');
  const [cardsPerRow, setCardsPerRow] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches ? 5 : 8
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 640px)');
    const sync = (e) => setCardsPerRow(e.matches ? 5 : 8);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [customizations, setCustomizations] = useState(() => {
    const saved = getGameConfig('eightamerican', 'customizations', {
      difficulty: 'moyen',
      cardsPerPlayer: 8,
      playerCount: 2,
      jokerEnabled: false,
      matchFormat: 'single',
      theme: 'classic'
    });
    const difficulty = DIFFICULTY_INFO[saved?.difficulty] ? saved.difficulty : 'moyen';
    const savedCards = Number(saved?.cardsPerPlayer);
    return {
      difficulty,
      cardsPerPlayer: CARD_COUNT_OPTIONS.includes(savedCards)
        ? savedCards
        : getDefaultCardsForDifficulty(difficulty),
      playerCount: [2, 3, 4].includes(Number(saved?.playerCount)) ? Number(saved.playerCount) : 2,
      jokerEnabled: Boolean(saved?.jokerEnabled),
      matchFormat: saved?.matchFormat === 'match100' ? 'match100' : 'single',
      theme: VALID_THEMES.has(saved?.theme) ? saved.theme : 'classic'
    };
  });

  const activeDifficulty = isIntermission
    ? (DIFFICULTY_INFO[intermissionDifficulty] ? intermissionDifficulty : 'facile')
    : customizations.difficulty;
  const diffConfig = DIFFICULTY_INFO[activeDifficulty];
  const effectivePlayerCount = isIntermission ? 2 : customizations.playerCount;
  const effectiveJokerEnabled = isIntermission ? false : customizations.jokerEnabled;
  const effectiveMatchFormat = isIntermission ? 'single' : customizations.matchFormat;
  const initialHandSize = isIntermission ? 5 : customizations.cardsPerPlayer;

  const [roundState, setRoundState] = useState(() =>
    createRoundState({
      playerCount: effectivePlayerCount,
      cardsPerPlayer: initialHandSize,
      jokerEnabled: effectiveJokerEnabled
    })
  );
  const [roundNumber, setRoundNumber] = useState(1);
  const [matchScores, setMatchScores] = useState({});
  const [hintTarget, setHintTarget] = useState(null);
  const [victoryOpen, setVictoryOpen] = useState(false);
  const [finalScore, setFinalScore] = useState(0);

  const persistCustom = useCallback((patch) => {
    setCustomizations((prev) => {
      const next = { ...prev, ...patch };
      updateGameConfig('eightamerican', 'customizations', next);
      return next;
    });
  }, []);

  const startMatch = useCallback(
    (overrides = {}) => {
      const pCount = isIntermission ? 2 : (overrides.playerCount ?? customizations.playerCount);
      const useJoker = isIntermission ? false : (overrides.jokerEnabled ?? customizations.jokerEnabled);
      const handSize = isIntermission ? 5 : (overrides.cardsPerPlayer ?? customizations.cardsPerPlayer);

      sound.playClick();
      if (isRandomThemeEnabled('eightamerican')) {
        persistCustom({ theme: pickRandomTheme('eightamerican', customizations.theme) });
      }

      const fresh = createRoundState({
        playerCount: pCount,
        cardsPerPlayer: handSize,
        jokerEnabled: useJoker,
        startingPlayerIdx: 0
      });

      const zeroScores = {};
      fresh.players.forEach((p) => {
        zeroScores[p.id] = 0;
      });

      setRoundState(fresh);
      setMatchScores(zeroScores);
      setRoundNumber(1);
      setHintTarget(null);
      setVictoryOpen(false);
      setFinalScore(0);
      setScreen('playing');
      sound.startBGM();
    },
    [
      isIntermission,
      customizations.playerCount,
      customizations.jokerEnabled,
      customizations.cardsPerPlayer,
      customizations.theme,
      persistCustom
    ]
  );

  const startNextRound = useCallback(() => {
    sound.playClick();
    const nextRoundNum = roundNumber + 1;
    const starterIdx = (nextRoundNum - 1) % effectivePlayerCount;
    const fresh = createRoundState({
      playerCount: effectivePlayerCount,
      cardsPerPlayer: initialHandSize,
      jokerEnabled: effectiveJokerEnabled,
      startingPlayerIdx: starterIdx
    });
    setRoundState(fresh);
    setRoundNumber(nextRoundNum);
    setHintTarget(null);
  }, [roundNumber, effectivePlayerCount, initialHandSize, effectiveJokerEnabled]);

  useEffect(() => {
    if (isIntermission) {
      const timer = setTimeout(() => startMatch(), 0);
      return () => clearTimeout(timer);
    }
  }, [isIntermission, startMatch]);

  const humanNeedsSuit =
    screen === 'playing' &&
    roundState.phase === 'chooseSuit' &&
    roundState.players[roundState.suitChooserIdx ?? roundState.currentIdx]?.isHuman;

  useEffect(() => {
    const dialog = suitDialogRef.current;
    if (!dialog) return;
    if (humanNeedsSuit && !dialog.open) {
      dialog.showModal();
    } else if (!humanNeedsSuit && dialog.open) {
      dialog.close();
    }
  }, [humanNeedsSuit]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (screen === 'playing' && roundState.phase !== 'over') {
        e.preventDefault();
        e.returnValue = 'Voulez-vous vraiment quitter la partie ?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [screen, roundState.phase]);

  const lastHandledWinRef = useRef(null);
  useEffect(() => {
    if (screen !== 'playing' || roundState.phase !== 'over') {
      lastHandledWinRef.current = null;
      return;
    }

    const winSignature = `${roundNumber}-${roundState.winnerIdx}-${roundState.discardPile.length}`;
    if (lastHandledWinRef.current === winSignature) return;
    lastHandledWinRef.current = winSignature;

    const winner = roundState.players[roundState.winnerIdx];
    const gained = roundState.roundPoints;
    const nextScores = { ...matchScores };
    if (winner) {
      nextScores[winner.id] = (nextScores[winner.id] || 0) + gained;
    }

    const humanWonMatch =
      winner?.isHuman &&
      (effectiveMatchFormat === 'single' || (nextScores.human || 0) >= MATCH_TARGET_SCORE);

    const timer = setTimeout(() => {
      setMatchScores(nextScores);

      if (humanWonMatch) {
        sound.stopBGM();
        haptic.success();
        const savedPoints = Math.max(effectiveMatchFormat === 'single' ? gained : nextScores.human, 100);
        setFinalScore(savedPoints);

        if (isIntermission && replaySameIntermission) {
          onToggleReplaySameIntermission?.(false);
          setTimeout(() => startMatch(), 900);
        } else {
          setVictoryOpen(true);
          onScoreSave?.('eightamerican', savedPoints);
        }
      } else if (!winner?.isHuman) {
        sound.playShake();
        haptic.warning();
      } else {
        sound.playScore();
        haptic.success();
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [
    screen,
    roundState.phase,
    roundState.winnerIdx,
    roundState.roundPoints,
    roundState.discardPile.length,
    roundState.players,
    roundNumber,
    matchScores,
    effectiveMatchFormat,
    isIntermission,
    replaySameIntermission,
    onToggleReplaySameIntermission,
    onScoreSave,
    startMatch
  ]);

  useEffect(() => {
    if (screen !== 'playing' || roundState.phase === 'over') return;
    const activeIdx = roundState.phase === 'chooseSuit'
      ? (roundState.suitChooserIdx ?? roundState.currentIdx)
      : roundState.currentIdx;
    const activePlayer = roundState.players[activeIdx];
    if (!activePlayer || activePlayer.isHuman) return;

    const delay = roundState.phase === 'chooseSuit' ? 480 : 720;
    const timer = setTimeout(() => {
      const action = chooseAiAction(roundState, activeDifficulty);
      if (action.type === 'chooseSuit') {
        const res = applyChooseSuit(roundState, action.suit);
        if (res.ok) {
          sound.playPowerup();
          setRoundState(res.state);
        }
      } else if (action.type === 'play') {
        const res = applyPlay(roundState, activeIdx, action.cardId);
        if (res.ok) {
          if (res.effect === 'attack' || res.effect === 'joker_counter') {
            sound.playPowerup();
          } else {
            sound.playBallDrop();
          }
          setRoundState(res.state);
        }
      } else {
        const res = applyDraw(roundState, activeIdx);
        if (res.ok) {
          sound.playClick();
          setRoundState(res.state);
        }
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [screen, roundState, activeDifficulty]);

  const humanPlayer = roundState.players[0];
  const isHumanTurn =
    screen === 'playing' &&
    roundState.phase === 'play' &&
    roundState.currentIdx === 0;

  const playableIds = useMemo(() => {
    if (!isHumanTurn) return new Set();
    return new Set(getPlayableCards(roundState, 0).map((c) => c.id));
  }, [isHumanTurn, roundState]);

  const handRows = useMemo(() => {
    const hand = sortHand(humanPlayer?.hand || []);
    const rows = [];
    for (let i = 0; i < hand.length; i += cardsPerRow) {
      rows.push(hand.slice(i, i + cardsPerRow));
    }
    return rows;
  }, [humanPlayer?.hand, cardsPerRow]);

  const handleHumanPlayCard = (card) => {
    if (!isHumanTurn) return;
    const res = applyPlay(roundState, 0, card.id);
    if (!res.ok) {
      sound.playShake();
      haptic.warning();
      return;
    }
    setHintTarget(null);
    if (res.effect === 'wild' || res.effect === 'joker_counter' || res.effect === 'attack') {
      sound.playPowerup();
    } else {
      sound.playBallDrop();
    }
    haptic.tap(20);
    setRoundState(res.state);
  };

  const handleHumanDraw = () => {
    if (!isHumanTurn) return;
    const res = applyDraw(roundState, 0);
    if (!res.ok) {
      sound.playShake();
      return;
    }
    setHintTarget(null);
    sound.playClick();
    haptic.tap(20);
    setRoundState(res.state);
  };

  const handleHumanChooseSuit = (suitId) => {
    const res = applyChooseSuit(roundState, suitId);
    if (res.ok) {
      sound.playPowerup();
      haptic.tap(25);
      setRoundState(res.state);
    }
  };

  const handleRequestHint = () => {
    if (!diffConfig.allowHint || !isHumanTurn) return;
    const suggestion = chooseAiAction(roundState, 'moyen');
    sound.playPowerup();
    setHintTarget(suggestion);
  };

  const handleBackWithConfirm = async () => {
    if (screen === 'playing' && roundState.phase !== 'over') {
      const ok = await confirm({
        title: 'Quitter Le 8 Américain ?',
        message: 'Voulez-vous vraiment quitter la partie en cours ?',
        confirmText: 'Oui, quitter',
        cancelText: 'Continuer à jouer',
        confirmVariant: 'danger'
      });
      if (ok) {
        sound.stopBGM();
        onBack();
      }
    } else {
      sound.stopBGM();
      onBack();
    }
  };

  const handleChangeTheme = () => {
    persistCustom({ theme: pickRandomTheme('eightamerican', customizations.theme) });
    sound.playPowerup?.();
  };

  if (showCollection) {
    return (
      <EightAmericanCollection
        onClose={() => setShowCollection(false)}
        currentSelections={customizations}
        onSelect={(category, value) => {
          const patch = category === 'difficulty'
            ? { difficulty: value, cardsPerPlayer: getDefaultCardsForDifficulty(value) }
            : { [category]: value };
          persistCustom(patch);
          setShowCollection(false);
          if (screen === 'playing' && category !== 'theme') {
            startMatch(patch);
          }
        }}
      />
    );
  }

  const topDiscard = getTopDiscard(roundState);
  const activeSuitObj = SUIT_BY_ID[roundState.activeSuit] || SUITS[0];
  const opponents = roundState.players.slice(1);
  const activeActorIdx = roundState.phase === 'chooseSuit'
    ? (roundState.suitChooserIdx ?? roundState.currentIdx)
    : roundState.currentIdx;
  const activeActor = roundState.players[activeActorIdx];
  const mustDrawNow = isHumanTurn && playableIds.size === 0;

  const intermissionProgress = victoryOpen
    ? 1
    : Math.max(0, Math.min(1, (initialHandSize - (humanPlayer?.hand.length || 0)) / initialHandSize));

  const winnerPlayer = roundState.winnerIdx !== null ? roundState.players[roundState.winnerIdx] : null;
  const matchLeaderReached = Object.values(matchScores).some((pts) => pts >= MATCH_TARGET_SCORE);
  const showNonVictoryResult =
    screen === 'playing' &&
    roundState.phase === 'over' &&
    !victoryOpen &&
    !(isIntermission && winnerPlayer?.isHuman);

  const themeClass = `eight-american--theme-${VALID_THEMES.has(customizations.theme) ? customizations.theme : 'classic'}`;
  const handRowModifier = handRows.length >= 4
    ? 'eight-american__hand--rows-4'
    : handRows.length === 3
      ? 'eight-american__hand--rows-3'
      : '';

  return (
    <>
      {showIntro && !isIntermission && (
        <GameIntro
          gameName="LE 8 AMÉRICAIN"
          icon="8️⃣"
          colors={['#10b981', '#0284c7', '#f59e0b']}
          particleType="cards"
          extraSwitches={[
            {
              id: 'joker',
              label: 'Joker :',
              value: customizations.jokerEnabled,
              onChange: (nextVal) => persistCustom({ jokerEnabled: nextVal }),
              onLabel: 'OUI',
              offLabel: 'NON',
              title: 'Ajoute 1 Joker : pare un As (+1) ou un 2 (+2), sinon agit comme un 8'
            }
          ]}
          onComplete={(isRand) => {
            setShowIntro(false);
            const activeRand = isRand || isRandomThemeEnabled('eightamerican');
            setRandomThemeEnabled('eightamerican', activeRand);
            if (activeRand) {
              persistCustom({ theme: pickRandomTheme('eightamerican', customizations.theme) });
            }
          }}
        />
      )}

      <div className={`eight-american ${themeClass} ${screen === 'menu' ? 'eight-american--menu' : 'eight-american--playing'}`}>
        {!isIntermission && (
          <GameHeader
            key={randomThemeActive ? 'ea-rand' : 'ea-fixed'}
            title="8 AMÉRICAIN"
            backText={screen === 'playing' ? '←' : '← Retour'}
            compact={screen === 'playing'}
            gameId="eightamerican"
            onLaunchIntermission={onLaunchIntermission || onIntermissionRequest}
            onChangeTheme={handleChangeTheme}
            onBack={handleBackWithConfirm}
            onRestart={screen === 'playing' ? () => startMatch() : undefined}
            onHint={screen === 'playing' && diffConfig.allowHint ? handleRequestHint : undefined}
            hintDisabled={!isHumanTurn}
            onShop={() => setShowCollection(true)}
            showBgmToggle={false}
          />
        )}

        {isIntermission && screen === 'playing' && (
          <IntermissionHeader
            instructionText="Videz vos 5 cartes !"
            onRestart={() => startMatch()}
            onOtherGame={onIntermissionRequest}
            onSkip={() => onIntermissionComplete?.(false)}
            replaySame={replaySameIntermission}
            onToggleReplaySame={onToggleReplaySameIntermission}
            progress={intermissionProgress}
          />
        )}

        {screen === 'menu' && !isIntermission && (
          <section className="eight-american__menu" aria-label="Configuration du 8 Américain">
            <div className="eight-american__menu-hero">
              <div className="eight-american__menu-icon" aria-hidden="true">8️⃣</div>
              <h2 className="eight-american__menu-title">Le 8 Américain</h2>
            </div>

            <div className="eight-american__setup-grid">
              <div className="eight-american__setup-card">
                <h3 className="eight-american__setup-label">Difficulté</h3>
                <div className="eight-american__choice-row">
                  {Object.values(DIFFICULTY_INFO).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={customizations.difficulty === d.id}
                      onClick={() => {
                        sound.playClick();
                        persistCustom({
                          difficulty: d.id,
                          cardsPerPlayer: getDefaultCardsForDifficulty(d.id)
                        });
                      }}
                      className={`eight-american__choice-btn ${
                        customizations.difficulty === d.id ? 'eight-american__choice-btn--active' : ''
                      }`}
                    >
                      {d.icon} {d.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="eight-american__setup-card">
                <h3 className="eight-american__setup-label">Cartes au départ</h3>
                <div className="eight-american__choice-row eight-american__choice-row--nowrap">
                  {CARD_COUNT_OPTIONS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={customizations.cardsPerPlayer === count}
                      aria-label={`${count} cartes au départ`}
                      onClick={() => {
                        sound.playClick();
                        persistCustom({ cardsPerPlayer: count });
                      }}
                      className={`eight-american__choice-btn eight-american__choice-btn--compact ${
                        customizations.cardsPerPlayer === count ? 'eight-american__choice-btn--active' : ''
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div className="eight-american__setup-card">
                <h3 className="eight-american__setup-label">Joueurs</h3>
                <div className="eight-american__choice-row">
                  {[2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={customizations.playerCount === count}
                      onClick={() => {
                        sound.playClick();
                        persistCustom({ playerCount: count });
                      }}
                      className={`eight-american__choice-btn ${
                        customizations.playerCount === count ? 'eight-american__choice-btn--active' : ''
                      }`}
                    >
                      {count === 2 ? 'Duel (2)' : `${count} joueurs`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="eight-american__setup-card">
                <h3 className="eight-american__setup-label">Format &amp; Joker</h3>
                <div className="eight-american__choice-row">
                  <button
                    type="button"
                    aria-pressed={customizations.matchFormat === 'single'}
                    onClick={() => {
                      sound.playClick();
                      persistCustom({ matchFormat: 'single' });
                    }}
                    className={`eight-american__choice-btn ${
                      customizations.matchFormat === 'single' ? 'eight-american__choice-btn--active' : ''
                    }`}
                  >
                    ⚡ 1 manche
                  </button>
                  <button
                    type="button"
                    aria-pressed={customizations.matchFormat === 'match100'}
                    onClick={() => {
                      sound.playClick();
                      persistCustom({ matchFormat: 'match100' });
                    }}
                    className={`eight-american__choice-btn ${
                      customizations.matchFormat === 'match100' ? 'eight-american__choice-btn--active' : ''
                    }`}
                  >
                    🏆 100 pts
                  </button>
                  <button
                    type="button"
                    aria-pressed={customizations.jokerEnabled}
                    onClick={() => {
                      sound.playClick();
                      persistCustom({ jokerEnabled: !customizations.jokerEnabled });
                    }}
                    className={`eight-american__choice-btn ${
                      customizations.jokerEnabled ? 'eight-american__choice-btn--joker-active' : ''
                    }`}
                  >
                    🃏 Joker : {customizations.jokerEnabled ? 'OUI' : 'NON'}
                  </button>
                </div>
              </div>
            </div>

            <ul className="eight-american__rules-legend" aria-label="Cartes spéciales">
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">8</span>
                <span>Couleur</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">A</span>
                <span>+1</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">2</span>
                <span>+2</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">J</span>
                <span>⏭</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">10</span>
                <span>⇄</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge eight-american__rule-badge--joker">🃏</span>
                <span>Pare / 8</span>
              </li>
            </ul>

            <button
              type="button"
              onClick={() => startMatch()}
              className="eight-american__start-btn"
            >
              Jouer
            </button>
          </section>
        )}

        {screen === 'playing' && (
          <div
            className={`eight-american__table eight-american__table--tone-${activeSuitObj.tone} eight-american__table--suit-${activeSuitObj.key}`}
          >
            {/* Annonce discrète pour lecteur d'écran sans encombrer l'écran */}
            <span className="eight-american__sr-only" aria-live="polite">
              {roundState.log}
            </span>

            {/* Adversaires IA : mini-cadres façon bloc « À VOUS » (agrandi pour l'adversaire actif) */}
            <div
              className={`eight-american__opponents ${
                opponents.length === 1 ? 'eight-american__opponents--single' : ''
              }`.trim()}
            >
              {opponents.map((opp, idx) => {
                const realIdx = idx + 1;
                const isTurn = activeActorIdx === realIdx && roundState.phase !== 'over';
                const maxVisibleBacks = isTurn ? 12 : opponents.length > 1 ? 8 : 10;
                const visibleBacks = Math.min(opp.hand.length, maxVisibleBacks);
                const hiddenExtra = Math.max(0, opp.hand.length - visibleBacks);
                const isCrowded = visibleBacks >= 7;

                return (
                  <div
                    key={opp.id}
                    className={`eight-american__opponent ${
                      isTurn ? 'eight-american__opponent--active' : 'eight-american__opponent--mini'
                    }`}
                    aria-current={isTurn ? 'step' : undefined}
                  >
                    <div className="eight-american__opponent-strip">
                      <span
                        className={`eight-american__opponent-badge ${
                          isTurn ? 'eight-american__opponent-badge--active' : ''
                        }`.trim()}
                      >
                        {isTurn && <span className="eight-american__turn-dot" aria-hidden="true" />}
                        <span className="eight-american__opponent-avatar" aria-hidden="true">
                          {opp.avatar}
                        </span>
                        <span className="eight-american__opponent-name">{opp.name}</span>
                      </span>

                      <span className="eight-american__opponent-badges">
                        {effectiveMatchFormat === 'match100' && (
                          <span className="eight-american__opponent-pts">
                            {matchScores[opp.id] || 0}p
                          </span>
                        )}
                        <span
                          className={`eight-american__opponent-count ${
                            opp.hand.length === 1 ? 'eight-american__opponent-count--last' : ''
                          }`}
                          aria-label={`${opp.hand.length} carte${opp.hand.length > 1 ? 's' : ''}`}
                        >
                          {opp.hand.length === 1 ? '1!' : opp.hand.length}
                        </span>
                      </span>
                    </div>

                    <div
                      className={`eight-american__opponent-hand ${
                        isCrowded ? 'eight-american__opponent-hand--crowded' : ''
                      }`.trim()}
                      aria-hidden="true"
                    >
                      {Array.from({ length: visibleBacks }).map((_, bIdx) => (
                        <div
                          key={bIdx}
                          className={`eight-american__opponent-card ${
                            bIdx > 0 ? 'eight-american__opponent-card--overlapped' : ''
                          }`.trim()}
                        >
                          <PlayingCard faceDown interactive={false} />
                        </div>
                      ))}
                      {hiddenExtra > 0 && (
                        <span className="eight-american__opponent-more">+{hiddenExtra}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Zone centrale : Tapis à la forme & couleur demandée + Pioche · Indicateurs · Défausse */}
            <div className="eight-american__center">
              <div
                key={activeSuitObj.key}
                className={`eight-american__felt-emblem eight-american__felt-emblem--${activeSuitObj.tone} eight-american__felt-emblem--${activeSuitObj.key}`}
                aria-hidden="true"
              >
                <SuitIcon suit={activeSuitObj.id} className="eight-american__felt-emblem-svg" />
              </div>

              <div className="eight-american__piles-row">
                <div className="eight-american__pile-box">
                  <div className="eight-american__deck-wrap">
                    <span
                      className={`eight-american__deck-badge ${
                        roundState.pending.count > 0
                          ? 'eight-american__deck-badge--attack'
                          : mustDrawNow
                            ? 'eight-american__deck-badge--prompt'
                            : ''
                      }`}
                    >
                      {roundState.pending.count > 0
                        ? `+${roundState.pending.count}`
                        : mustDrawNow
                          ? '+1'
                          : roundState.drawPile.length}
                    </span>
                    <PlayingCard
                      faceDown
                      playable={mustDrawNow}
                      hint={hintTarget?.type === 'draw'}
                      disabled={!isHumanTurn}
                      ariaLabel={
                        roundState.pending.count > 0
                          ? `Piocher ${roundState.pending.count} cartes`
                          : `Piocher (${roundState.drawPile.length} cartes)`
                      }
                      onClick={handleHumanDraw}
                    />
                  </div>
                </div>

                <div className="eight-american__indicators">
                  <div
                    className={`eight-american__suit-chip ${
                      activeSuitObj.tone === 'red'
                        ? 'eight-american__suit-chip--red'
                        : 'eight-american__suit-chip--black'
                    } eight-american__suit-chip--${activeSuitObj.key}`}
                    role="img"
                    aria-label={`Couleur demandée : ${getSuitLabelFr(activeSuitObj.id)}`}
                  >
                    <SuitIcon suit={activeSuitObj.id} className="eight-american__suit-chip-icon" />
                  </div>

                  <div className="eight-american__meta-icons">
                    <span
                      className="eight-american__direction-pill"
                      aria-label={roundState.direction === 1 ? 'Sens horaire' : 'Sens inverse'}
                    >
                      {roundState.direction === 1 ? '↻' : '↺'}
                    </span>

                    {roundState.pending.count > 0 && (
                      <span className="eight-american__attack-pill">
                        ⚡+{roundState.pending.count}
                      </span>
                    )}
                  </div>
                </div>

                <div className="eight-american__pile-box">
                  <PlayingCard card={topDiscard} largeIndex interactive={false} />
                </div>
              </div>
            </div>

            {/* Zone joueur : halo vert actif / tamisé en attente + rangées superposées montantes */}
            <div
              className={`eight-american__player-area ${
                isHumanTurn || humanNeedsSuit
                  ? 'eight-american__player-area--active'
                  : 'eight-american__player-area--waiting'
              }`}
            >
              <div className="eight-american__turn-strip">
                {isHumanTurn ? (
                  roundState.pending.count > 0 ? (
                    <span className="eight-american__turn-badge eight-american__turn-badge--attack">
                      <span className="eight-american__turn-dot" aria-hidden="true" />
                      <span>⚡ +{roundState.pending.count} · À vous</span>
                    </span>
                  ) : (
                    <span className="eight-american__turn-badge eight-american__turn-badge--human">
                      <span className="eight-american__turn-dot" aria-hidden="true" />
                      <span>À vous</span>
                    </span>
                  )
                ) : humanNeedsSuit ? (
                  <span className="eight-american__turn-badge eight-american__turn-badge--human">
                    <span>Couleur ?</span>
                  </span>
                ) : activeActor && !activeActor.isHuman ? (
                  <span className="eight-american__turn-badge eight-american__turn-badge--ai">
                    <span aria-hidden="true">{activeActor.avatar}</span>
                    <span>{activeActor.name}…</span>
                  </span>
                ) : null}

                {effectiveMatchFormat === 'match100' && (
                  <span className="eight-american__score-mini">
                    {matchScores.human || 0}/{MATCH_TARGET_SCORE}p
                  </span>
                )}
              </div>

              <div
                className={`eight-american__hand ${handRowModifier}`.trim()}
                role="group"
                aria-label="Votre main"
                style={{ '--ea-cards-per-row': cardsPerRow }}
              >
                {handRows.map((rowCards, rowIdx) => (
                  <div
                    key={`row-${rowIdx}`}
                    className={`eight-american__hand-row ${
                      rowIdx > 0 ? 'eight-american__hand-row--overlapped' : ''
                    }`}
                    style={{ '--ea-row-index': rowIdx }}
                  >
                    {rowCards.map((card) => {
                      const canPlay = isHumanTurn && playableIds.has(card.id);
                      const shouldHighlight = diffConfig.highlightPlayable && canPlay;
                      const shouldDim = isHumanTurn && diffConfig.highlightPlayable && !canPlay;
                      const isHinted = hintTarget?.type === 'play' && hintTarget.cardId === card.id;

                      return (
                        <div key={card.id} className="eight-american__hand-item">
                          <PlayingCard
                            card={card}
                            largeIndex
                            playable={shouldHighlight}
                            dimmed={shouldDim}
                            hint={isHinted}
                            disabled={!isHumanTurn}
                            onClick={() => handleHumanPlayCard(card)}
                          />
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Dialog natif de sélection de couleur (SVG nets et grands) */}
        <dialog
          ref={suitDialogRef}
          className="eight-american__suit-dialog"
          onCancel={(e) => e.preventDefault()}
        >
          <h3 className="eight-american__suit-dialog-title">Couleur ?</h3>
          <div className="eight-american__suit-grid">
            {SUITS.map((suit) => (
              <button
                key={suit.id}
                type="button"
                onClick={() => handleHumanChooseSuit(suit.id)}
                className={`eight-american__suit-option ${
                  suit.tone === 'red'
                    ? 'eight-american__suit-option--red'
                    : 'eight-american__suit-option--black'
                }`}
              >
                <SuitIcon suit={suit.id} className="eight-american__suit-option-icon" />
                <span className="eight-american__suit-option-label">{suit.labelFr}</span>
              </button>
            ))}
          </div>
        </dialog>

        {/* Fin de manche / défaite */}
        {showNonVictoryResult && winnerPlayer && (
          <div className="eight-american__result-backdrop" role="dialog" aria-modal="true">
            <div className="eight-american__result-card">
              <div className="eight-american__result-icon" aria-hidden="true">
                {winnerPlayer.isHuman ? '✨' : winnerPlayer.avatar}
              </div>
              <h3 className="eight-american__result-title">
                {winnerPlayer.isHuman
                  ? `Manche ${roundNumber} gagnée !`
                  : `${winnerPlayer.name} gagne`}
              </h3>
              <p className="eight-american__result-subtitle">
                +{roundState.roundPoints} pts
              </p>

              {effectiveMatchFormat === 'match100' && (
                <ul className="eight-american__scores-list">
                  {roundState.players.map((p) => (
                    <li
                      key={p.id}
                      className={`eight-american__scores-row ${
                        p.id === winnerPlayer.id ? 'eight-american__scores-row--winner' : ''
                      }`}
                    >
                      <span>{p.avatar} {p.name}</span>
                      <strong>{matchScores[p.id] || 0}/{MATCH_TARGET_SCORE}</strong>
                    </li>
                  ))}
                </ul>
              )}

              <div className="eight-american__result-actions">
                {effectiveMatchFormat === 'match100' && !matchLeaderReached ? (
                  <button
                    type="button"
                    onClick={startNextRound}
                    className="eight-american__result-btn"
                  >
                    ▶ Suivante
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => startMatch()}
                    className="eight-american__result-btn"
                  >
                    🔄 Rejouer
                  </button>
                )}

                {!isIntermission && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setScreen('menu');
                    }}
                    className="eight-american__result-btn eight-american__result-btn--secondary"
                  >
                    Menu
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <GameVictoryOverlay
          isOpen={victoryOpen}
          gameKey="eightamerican"
          score={finalScore}
          title="GAGNÉ !"
          badgeIcon="8️⃣"
          subtitle={
            effectiveMatchFormat === 'match100'
              ? `Match remporté en ${roundNumber} manche${roundNumber > 1 ? 's' : ''} !`
              : 'Main vidée !'
          }
          stats={[
            { label: 'Score', value: `${finalScore} pts`, color: '#10b981' },
            { label: 'Table', value: `${effectivePlayerCount} J`, color: '#38bdf8' }
          ]}
          onRestart={() => startMatch()}
          restartText="🔄 Rejouer"
          onContinue={() => startMatch()}
          continueText="Nouvelle Partie"
          onBack={onBack || (() => setScreen('menu'))}
          backText="← Hub"
          isIntermission={isIntermission}
          onIntermissionComplete={onIntermissionComplete}
          onIntermissionRequest={onIntermissionRequest}
          upcomingIntermission={upcomingIntermission}
          onSelectUpcomingIntermission={onSelectUpcomingIntermission}
          onShuffleUpcomingIntermission={onShuffleUpcomingIntermission}
          intermissionConfig={intermissionConfig}
          intermissionGames={intermissionGames}
        />
      </div>
    </>
  );
}
