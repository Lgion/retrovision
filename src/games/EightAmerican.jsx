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
import PlayingCard from '../components/PlayingCard';
import GameIntro from '../components/GameIntro';
import GameHeader from '../components/GameHeader';
import IntermissionHeader from '../components/IntermissionHeader';
import GameVictoryOverlay from '../components/GameVictoryOverlay';
import EightAmericanCollection from './EightAmericanCollection';
import {
  DIFFICULTY_INFO,
  applyChooseSuit,
  applyDraw,
  applyPassAfterDraw,
  applyPlay,
  chooseAiAction,
  createRoundState,
  getPlayableCards,
  getTopDiscard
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

  const [customizations, setCustomizations] = useState(() => {
    const saved = getGameConfig('eightamerican', 'customizations', {
      difficulty: 'moyen',
      playerCount: 2,
      jokerEnabled: false,
      matchFormat: 'single',
      theme: 'classic'
    });
    return {
      difficulty: DIFFICULTY_INFO[saved?.difficulty] ? saved.difficulty : 'moyen',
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
  const initialHandSize = isIntermission ? 5 : 8;

  const [roundState, setRoundState] = useState(() =>
    createRoundState({
      playerCount: effectivePlayerCount,
      cardsPerPlayer: initialHandSize,
      jokerEnabled: effectiveJokerEnabled
    })
  );
  const [roundNumber, setRoundNumber] = useState(1);
  const [matchScores, setMatchScores] = useState({});
  const [hintTarget, setHintTarget] = useState(null); // { type: 'play', cardId } | { type: 'draw' } | null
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
      const handSize = isIntermission ? 5 : 8;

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
    [isIntermission, customizations.playerCount, customizations.jokerEnabled, customizations.theme, persistCustom]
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

  // Démarrage automatique en Entracte
  useEffect(() => {
    if (isIntermission) {
      const timer = setTimeout(() => startMatch(), 0);
      return () => clearTimeout(timer);
    }
  }, [isIntermission, startMatch]);

  // Ouverture / fermeture du <dialog> natif pour choisir la couleur (8 ou Joker humain)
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

  // Protection avant fermeture navigateur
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

  // Gestion de fin de manche / match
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

  // Tours séquencés de l'IA
  useEffect(() => {
    if (screen !== 'playing' || roundState.phase === 'over') return;
    const activeIdx = roundState.phase === 'chooseSuit'
      ? (roundState.suitChooserIdx ?? roundState.currentIdx)
      : roundState.currentIdx;
    const activePlayer = roundState.players[activeIdx];
    if (!activePlayer || activePlayer.isHuman) return;

    const delay = roundState.phase === 'chooseSuit' ? 500 : 750;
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
      } else if (action.type === 'pass') {
        const res = applyPassAfterDraw(roundState, activeIdx);
        if (res.ok) {
          sound.playClick();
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
    if (roundState.pending.count === 0 && roundState.hasDrawnThisTurn) return;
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

  const handleHumanPass = () => {
    if (!isHumanTurn || !roundState.hasDrawnThisTurn) return;
    const res = applyPassAfterDraw(roundState, 0);
    if (res.ok) {
      setHintTarget(null);
      sound.playClick();
      setRoundState(res.state);
    }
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
          const patch = { [category]: value };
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

      <div className={`eight-american ${themeClass}`}>
        {!isIntermission && (
          <GameHeader
            key={randomThemeActive ? 'ea-rand' : 'ea-fixed'}
            title="LE 8 AMÉRICAIN"
            subtitle={
              screen === 'playing'
                ? `${diffConfig.icon} ${diffConfig.name} · ${effectivePlayerCount} joueurs`
                : 'Cartes, couleurs & tactique'
            }
            gameId="eightamerican"
            onLaunchIntermission={onLaunchIntermission || onIntermissionRequest}
            onChangeTheme={handleChangeTheme}
            onBack={handleBackWithConfirm}
            onRestart={screen === 'playing' ? () => startMatch() : undefined}
            onHint={screen === 'playing' && diffConfig.allowHint ? handleRequestHint : undefined}
            hintDisabled={!isHumanTurn}
            onShop={() => setShowCollection(true)}
            showBgmToggle={false}
            centerContent={
              screen === 'playing' ? (
                <div className="eight-american__hud">
                  <span className="eight-american__hud-pill">
                    Pioche : <strong className="eight-american__hud-value">{roundState.drawPile.length}</strong>
                  </span>
                  {effectiveMatchFormat === 'match100' && (
                    <span className="eight-american__hud-pill">
                      Manche <strong className="eight-american__hud-value">{roundNumber}</strong> · Score{' '}
                      <strong className="eight-american__hud-value">{matchScores.human || 0}/{MATCH_TARGET_SCORE}</strong>
                    </span>
                  )}
                  {effectiveJokerEnabled && (
                    <span className="eight-american__hud-pill eight-american__hud-pill--joker">
                      🃏 Joker actif
                    </span>
                  )}
                </div>
              ) : null
            }
            extraControls={
              screen === 'playing' ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setScreen('menu');
                  }}
                  className="eight-american__header-btn"
                >
                  📋 Options
                </button>
              ) : null
            }
          />
        )}

        {isIntermission && screen === 'playing' && (
          <IntermissionHeader
            instructionText="Videz votre main de 5 cartes avant votre adversaire !"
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
              <h2 className="eight-american__menu-title">Préparez votre table de 8 Américain</h2>
              <p className="eight-american__menu-subtitle">
                Débarrassez-vous de toutes vos cartes en posant la même couleur ou la même valeur
                que la défausse.
              </p>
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
                        persistCustom({ difficulty: d.id });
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
                <h3 className="eight-american__setup-label">Nombre de joueurs</h3>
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
                    🏆 Match 100 pts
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

            <ul className="eight-american__rules-legend" aria-label="Rappel des cartes spéciales">
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">8</span>
                <span>Change la couleur demandée</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">A</span>
                <span>+1 carte cumulable (As sur As)</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">2</span>
                <span>+2 cartes cumulable (2 sur 2)</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">J</span>
                <span>Saute le tour du suivant</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge">10</span>
                <span>Inverse le sens du jeu</span>
              </li>
              <li className="eight-american__rule-item">
                <span className="eight-american__rule-badge eight-american__rule-badge--joker">🃏</span>
                <span>Option : pare As/2, sinon agit comme un 8</span>
              </li>
            </ul>

            <button
              type="button"
              onClick={() => startMatch()}
              className="eight-american__start-btn"
            >
              Distribuer les cartes
            </button>
          </section>
        )}

        {screen === 'playing' && (
          <div className="eight-american__table">
            {/* Adversaires IA */}
            <div className="eight-american__opponents">
              {opponents.map((opp, idx) => {
                const realIdx = idx + 1;
                const isTurn = roundState.currentIdx === realIdx && roundState.phase !== 'over';
                const visibleBacks = Math.min(opp.hand.length, 6);

                return (
                  <div
                    key={opp.id}
                    className={`eight-american__opponent ${
                      isTurn ? 'eight-american__opponent--active' : ''
                    }`}
                  >
                    <div className="eight-american__opponent-header">
                      <span className="eight-american__opponent-name">
                        <span aria-hidden="true">{opp.avatar}</span>
                        <span>{opp.name}</span>
                      </span>
                      <span
                        className={`eight-american__opponent-count ${
                          opp.hand.length === 1 ? 'eight-american__opponent-count--last' : ''
                        }`}
                      >
                        {opp.hand.length === 1 ? 'Dernière !' : `${opp.hand.length} cartes`}
                      </span>
                    </div>

                    <div className="eight-american__opponent-cards" aria-hidden="true">
                      {Array.from({ length: visibleBacks }).map((_, bIdx) => (
                        <div key={bIdx} className="eight-american__mini-back">
                          <PlayingCard faceDown interactive={false} />
                        </div>
                      ))}
                    </div>

                    {effectiveMatchFormat === 'match100' && (
                      <div className="eight-american__opponent-score">
                        Score : {matchScores[opp.id] || 0} pts
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Zone centrale : Pioche, Défausse & Couleur active */}
            <div className="eight-american__center">
              <div className="eight-american__piles-row">
                <div className="eight-american__pile-box">
                  <span className="eight-american__pile-label">Pioche</span>
                  <div className="eight-american__deck-wrap">
                    <span
                      className={`eight-american__deck-badge ${
                        roundState.pending.count > 0 ? 'eight-american__deck-badge--attack' : ''
                      }`}
                    >
                      {roundState.pending.count > 0
                        ? `+${roundState.pending.count}`
                        : roundState.drawPile.length}
                    </span>
                    <PlayingCard
                      faceDown
                      playable={isHumanTurn && playableIds.size === 0 && !roundState.hasDrawnThisTurn}
                      hint={hintTarget?.type === 'draw'}
                      disabled={!isHumanTurn || (roundState.pending.count === 0 && roundState.hasDrawnThisTurn)}
                      ariaLabel={
                        roundState.pending.count > 0
                          ? `Subir la pénalité et piocher ${roundState.pending.count} cartes`
                          : `Piocher une carte (${roundState.drawPile.length} restantes)`
                      }
                      onClick={handleHumanDraw}
                    />
                  </div>
                </div>

                <div className="eight-american__pile-box">
                  <span className="eight-american__pile-label">Défausse</span>
                  <PlayingCard card={topDiscard} interactive={false} />
                </div>

                <div className="eight-american__indicators">
                  <div
                    className={`eight-american__suit-badge ${
                      activeSuitObj.tone === 'red'
                        ? 'eight-american__suit-badge--red'
                        : 'eight-american__suit-badge--black'
                    }`}
                  >
                    <span className="eight-american__suit-symbol" aria-hidden="true">
                      {activeSuitObj.id}
                    </span>
                    <span>{getSuitLabelFr(activeSuitObj.id)}</span>
                  </div>

                  <div className="eight-american__direction-chip">
                    <span aria-hidden="true">{roundState.direction === 1 ? '↻' : '↺'}</span>
                    <span>Sens {roundState.direction === 1 ? 'horaire' : 'inverse'}</span>
                  </div>

                  {roundState.pending.count > 0 && (
                    <div className="eight-american__attack-chip">
                      ⚡ Attaque +{roundState.pending.count} ({roundState.pending.kind === 'A' ? 'As' : '2'})
                    </div>
                  )}
                </div>
              </div>

              <div
                className={`eight-american__status-banner ${
                  isHumanTurn ? 'eight-american__status-banner--your-turn' : ''
                }`}
                aria-live="polite"
              >
                {roundState.log}
              </div>
            </div>

            {/* Main du joueur */}
            <div className="eight-american__player-area">
              <div className="eight-american__player-toolbar">
                <span className="eight-american__player-meta">
                  <span>🧑 Votre main ({humanPlayer.hand.length} carte{humanPlayer.hand.length > 1 ? 's' : ''})</span>
                </span>

                <div className="eight-american__player-actions">
                  {isHumanTurn && !roundState.hasDrawnThisTurn && (
                    <button
                      type="button"
                      onClick={handleHumanDraw}
                      className={`eight-american__action-btn ${
                        roundState.pending.count > 0 ? 'eight-american__action-btn--attack' : ''
                      }`}
                    >
                      {roundState.pending.count > 0
                        ? `Piocher +${roundState.pending.count}`
                        : '🃏 Piocher 1 carte'}
                    </button>
                  )}

                  {isHumanTurn && roundState.hasDrawnThisTurn && (
                    <button
                      type="button"
                      onClick={handleHumanPass}
                      className="eight-american__action-btn eight-american__action-btn--pass"
                    >
                      ⏭ Passer le tour
                    </button>
                  )}
                </div>
              </div>

              <div className="eight-american__hand" role="group" aria-label="Cartes dans votre main">
                {humanPlayer.hand.map((card) => {
                  const canPlay = isHumanTurn && playableIds.has(card.id);
                  const shouldHighlight = diffConfig.highlightPlayable && canPlay;
                  const shouldDim =
                    isHumanTurn &&
                    diffConfig.highlightPlayable &&
                    !canPlay;
                  const isHinted = hintTarget?.type === 'play' && hintTarget.cardId === card.id;

                  return (
                    <div key={card.id} className="eight-american__hand-item">
                      <PlayingCard
                        card={card}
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
            </div>
          </div>
        )}

        {/* Dialog natif de sélection de couleur après un 8 ou un Joker */}
        <dialog
          ref={suitDialogRef}
          className="eight-american__suit-dialog"
          onCancel={(e) => e.preventDefault()}
        >
          <h3 className="eight-american__suit-dialog-title">Choisissez la couleur demandée</h3>
          <p className="eight-american__suit-dialog-desc">
            Le joueur suivant devra jouer cette couleur ou une carte spéciale compatible.
          </p>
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
                <span className="eight-american__suit-option-symbol" aria-hidden="true">
                  {suit.id}
                </span>
                <span className="eight-american__suit-option-label">{suit.labelFr}</span>
              </button>
            ))}
          </div>
        </dialog>

        {/* Écran de fin de manche (défaite ou manche intermédiaire en Match 100 pts) */}
        {showNonVictoryResult && winnerPlayer && (
          <div className="eight-american__result-backdrop" role="dialog" aria-modal="true">
            <div className="eight-american__result-card">
              <div className="eight-american__result-icon" aria-hidden="true">
                {winnerPlayer.isHuman ? '✨' : winnerPlayer.avatar}
              </div>
              <h3 className="eight-american__result-title">
                {winnerPlayer.isHuman
                  ? `Manche ${roundNumber} remportée !`
                  : matchLeaderReached && effectiveMatchFormat === 'match100'
                    ? `${winnerPlayer.name} remporte le match !`
                    : `${winnerPlayer.name} remporte la manche`}
              </h3>
              <p className="eight-american__result-subtitle">
                +{roundState.roundPoints} points marqués sur cette manche.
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
                      <strong>{matchScores[p.id] || 0} / {MATCH_TARGET_SCORE} pts</strong>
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
                    ▶ Manche suivante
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
                    📋 Options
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
          title="MAGNIFIQUE !"
          badgeIcon="8️⃣"
          subtitle={
            effectiveMatchFormat === 'match100'
              ? `Match remporté en ${roundNumber} manche${roundNumber > 1 ? 's' : ''} !`
              : 'Vous avez vidé votre main en premier !'
          }
          stats={[
            { label: 'Score', value: `${finalScore} pts`, color: '#10b981' },
            { label: 'Table', value: `${effectivePlayerCount} joueurs`, color: '#38bdf8' }
          ]}
          onRestart={() => startMatch()}
          restartText="🔄 Rejouer"
          onContinue={() => startMatch()}
          continueText="Nouvelle Partie"
          onBack={onBack || (() => setScreen('menu'))}
          backText="← Retour au Hub"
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
