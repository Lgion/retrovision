import { useState, useEffect, useRef, useCallback } from 'react';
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
import { SUITS, RANKS_52 } from '../utils/cards';
import PlayingCard from '../components/PlayingCard';
import GameIntro from '../components/GameIntro';
import GameVictoryOverlay from '../components/GameVictoryOverlay';
import GameHeader from '../components/GameHeader';
import IntermissionHeader from '../components/IntermissionHeader';
import FreeCellCollection from './FreeCellCollection';
import {
  FREE_CELL_COUNT,
  FREECELL_MODES,
  FREECELL_MODE_LIST,
  applyMove,
  createInitialBoard,
  findHintMove,
  findQuickMoveForCard,
  findSafeAutoFoundationMove,
  getFoundationTotal,
  getFreeCellMode,
  isGameWon,
  isSelectableInCascade,
  mapIntermissionDifficultyToMode
} from './freecell/engine';
import { createVerifiedDeal } from './freecell/solver';
import './FreeCell.css';

const VALID_THEMES = new Set(['classic', 'dark', 'emerald', 'royal']);

export default function FreeCell({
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
  const randomThemeActive = useRandomTheme('freecell');
  const lastTapRef = useRef({ time: 0, cardId: null });

  const [showIntro, setShowIntro] = useState(!skipIntro && !isIntermission);
  const [gameState, setGameState] = useState(isIntermission ? 'playing' : 'menu');
  const [showCollection, setShowCollection] = useState(false);

  const [customizations, setCustomizations] = useState(() => {
    const saved = getGameConfig('freecell', 'customizations', {
      difficulty: 'moyen',
      theme: 'classic',
      autoFoundation: true
    });
    const modeId = saved?.difficulty && FREECELL_MODES[saved.difficulty] ? saved.difficulty : 'moyen';
    const theme = VALID_THEMES.has(saved?.theme) ? saved.theme : 'classic';
    const autoFoundation = saved?.autoFoundation !== undefined ? Boolean(saved.autoFoundation) : true;
    return { difficulty: modeId, theme, autoFoundation };
  });

  const activeModeId = isIntermission
    ? mapIntermissionDifficultyToMode(intermissionDifficulty)
    : customizations.difficulty;
  const activeMode = getFreeCellMode(activeModeId);
  const effectiveAutoFoundation = activeMode.allowAutoFoundation && customizations.autoFoundation;

  const [board, setBoard] = useState(() => {
    if (isIntermission) {
      const { cascades } = createVerifiedDeal(activeModeId);
      return createInitialBoard(activeModeId, cascades);
    }
    return {
      cascades: Array.from({ length: 8 }, () => []),
      freeCells: Array(FREE_CELL_COUNT).fill(null),
      foundations: { '♥': 0, '♦': 0, '♣': 0, '♠': 0 }
    };
  });

  const [selectedSource, setSelectedSource] = useState(null);
  const [hintMove, setHintMove] = useState(null);
  const [statusMessage, setStatusMessage] = useState(() =>
    isIntermission
      ? `${activeMode.icon} Mode ${activeMode.fullName} — 4 cases libres disponibles.`
      : ''
  );
  const [history, setHistory] = useState([]);
  const [moves, setMoves] = useState(0);
  const [victoryPhase, setVictoryPhase] = useState(0);

  const persistCustomizations = useCallback((patch) => {
    setCustomizations((prev) => {
      const next = { ...prev, ...patch };
      updateGameConfig('freecell', 'customizations', next);
      return next;
    });
  }, []);

  const triggerVictory = useCallback(
    (finalMoves) => {
      if (victoryPhase !== 0) return;
      sound.stopBGM();
      haptic.success();
      if (isIntermission && replaySameIntermission) {
        onToggleReplaySameIntermission?.(false);
        return;
      }
      setVictoryPhase(1);
      onScoreSave?.('FreeCell', Math.max(1000 - finalMoves * 5, 100));
    },
    [victoryPhase, isIntermission, replaySameIntermission, onToggleReplaySameIntermission, onScoreSave]
  );

  const startNewGame = (modeOverride = null) => {
    const targetModeId = modeOverride || activeModeId;
    const targetMode = getFreeCellMode(targetModeId);

    sound.playClick();
    if (isRandomThemeEnabled('freecell')) {
      setCustomizations((prev) => {
        const next = { ...prev, theme: pickRandomTheme('freecell', prev.theme) };
        updateGameConfig('freecell', 'customizations', next);
        return next;
      });
    }

    const { cascades } = createVerifiedDeal(targetModeId);
    const nextBoard = createInitialBoard(targetModeId, cascades);

    setBoard(nextBoard);
    setSelectedSource(null);
    setHintMove(null);
    setHistory([]);
    setMoves(0);
    setVictoryPhase(0);
    setStatusMessage(
      `${targetMode.icon} Mode ${targetMode.fullName} — 4 cases libres disponibles.`
    );
    setGameState('playing');
    sound.startBGM();
  };

  // Rejouer automatiquement la même entracte si l'option est active
  useEffect(() => {
    if (
      isIntermission &&
      replaySameIntermission &&
      gameState === 'playing' &&
      moves > 0 &&
      isGameWon(board.foundations, activeModeId)
    ) {
      onToggleReplaySameIntermission?.(false);
      const timer = setTimeout(() => {
        const targetMode = getFreeCellMode(activeModeId);
        const { cascades } = createVerifiedDeal(activeModeId);
        setBoard(createInitialBoard(activeModeId, cascades));
        setSelectedSource(null);
        setHintMove(null);
        setHistory([]);
        setMoves(0);
        setVictoryPhase(0);
        setStatusMessage(
          `${targetMode.icon} Mode ${targetMode.fullName} — 4 cases libres disponibles.`
        );
        sound.startBGM();
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [
    isIntermission,
    replaySameIntermission,
    gameState,
    moves,
    board.foundations,
    activeModeId,
    onToggleReplaySameIntermission
  ]);

  // Protection contre la fermeture accidentelle
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (gameState === 'playing' && victoryPhase === 0 && moves > 0) {
        e.preventDefault();
        e.returnValue = 'Voulez-vous vraiment quitter ?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [gameState, victoryPhase, moves]);

  // Auto-montée sûre vers les fondations (enchaînement fluide sans polluer l'historique Annuler)
  useEffect(() => {
    if (gameState !== 'playing' || victoryPhase !== 0 || !effectiveAutoFoundation) return;
    if (isGameWon(board.foundations, activeModeId)) return;

    const autoMove = findSafeAutoFoundationMove(board, activeModeId);
    if (!autoMove) return;

    const timer = setTimeout(() => {
      const res = applyMove(board, autoMove.src, autoMove.dest, activeModeId);
      if (!res.moved) return;
      setBoard(res.board);
      setSelectedSource(null);
      setHintMove(null);
      sound.playTubeComplete();
      if (isGameWon(res.board.foundations, activeModeId)) {
        triggerVictory(moves);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [board, gameState, victoryPhase, effectiveAutoFoundation, activeModeId, moves, triggerVictory]);

  const handleBackWithConfirm = async () => {
    if (gameState === 'playing' && victoryPhase === 0 && moves > 0) {
      const ok = await confirm({
        title: 'Quitter FreeCell ?',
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

  const executeMove = useCallback(
    (src, dest) => {
      const res = applyMove(board, src, dest, activeModeId);
      if (!res.moved) {
        sound.playShake();
        haptic.warning();
        setSelectedSource(null);
        return false;
      }

      const nextMoves = moves + 1;
      setHistory((prev) => [...prev, JSON.stringify(board)]);
      setBoard(res.board);
      setMoves(nextMoves);
      setSelectedSource(null);
      setHintMove(null);

      if (res.movedToFoundation) {
        sound.playTubeComplete();
      } else {
        sound.playBallDrop();
      }

      if (isGameWon(res.board.foundations, activeModeId)) {
        triggerVictory(nextMoves);
      }
      return true;
    },
    [board, moves, activeModeId, triggerVictory]
  );

  const undoMove = () => {
    if (history.length === 0 || victoryPhase !== 0) return;
    sound.playClick();
    const lastState = JSON.parse(history[history.length - 1]);
    setBoard(lastState);
    setHistory((prev) => prev.slice(0, -1));
    setMoves((m) => Math.max(0, m - 1));
    setSelectedSource(null);
    setHintMove(null);
  };

  const handleRequestHint = () => {
    if (!activeMode.allowHint || victoryPhase !== 0) return;
    const found = findHintMove(board, activeModeId);
    if (found) {
      sound.playPowerup();
      setHintMove(found);
      setSelectedSource(null);
      setStatusMessage('💡 Un coup conseillé est mis en évidence sur le plateau.');
    } else {
      sound.playShake();
      setStatusMessage('Aucun coup évident détecté — essayez d’annuler un coup.');
    }
  };

  const handleQuickMove = (src) => {
    if (victoryPhase !== 0) return;
    const dest = findQuickMoveForCard(board, src, activeModeId);
    if (dest) {
      executeMove(src, dest);
    } else {
      sound.playShake();
    }
  };

  const handleSlotOrCardClick = (locType, index, cardIndex = undefined) => {
    if (victoryPhase !== 0) return;

    if (!selectedSource) {
      if (locType === 'freecell' && board.freeCells[index]) {
        sound.playClick();
        setSelectedSource({ locType: 'freecell', index });
        setHintMove(null);
      } else if (locType === 'cascade' && board.cascades[index].length > 0) {
        const targetIdx = cardIndex !== undefined ? cardIndex : board.cascades[index].length - 1;
        if (isSelectableInCascade(board, index, targetIdx, activeModeId)) {
          sound.playClick();
          setSelectedSource({ locType: 'cascade', index, cardIndex: targetIdx });
          setHintMove(null);
        } else {
          sound.playShake();
        }
      }
      return;
    }

    // Désélection si même carte cliquée
    if (
      selectedSource.locType === locType &&
      selectedSource.index === index &&
      (locType !== 'cascade' || selectedSource.cardIndex === cardIndex)
    ) {
      sound.playClick();
      setSelectedSource(null);
      return;
    }

    // Sinon tenter le déplacement vers la destination cliquée
    executeMove(selectedSource, { locType, index });
  };

  const handleCardInteract = (e, card, locType, index, cardIndex = undefined) => {
    e.stopPropagation();
    const now = e.timeStamp;
    const isTail = locType === 'freecell' ||
      (locType === 'cascade' && cardIndex === board.cascades[index].length - 1);

    if (
      isTail &&
      now - lastTapRef.current.time < 420 &&
      lastTapRef.current.cardId === card.id
    ) {
      lastTapRef.current = { time: 0, cardId: null };
      handleQuickMove({ locType, index, cardIndex });
      return;
    }

    lastTapRef.current = { time: now, cardId: card.id };
    handleSlotOrCardClick(locType, index, cardIndex);
  };

  const handleDragStart = (e, locType, index, cardIndex = undefined) => {
    if (victoryPhase !== 0) return;
    if (locType === 'cascade' && !isSelectableInCascade(board, index, cardIndex, activeModeId)) {
      e.preventDefault();
      return;
    }
    const payload = { locType, index, cardIndex };
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    setSelectedSource(payload);
    setHintMove(null);
  };

  const handleDrop = (e, destType, destIdx) => {
    e.preventDefault();
    e.stopPropagation();
    if (victoryPhase !== 0) return;
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const src = JSON.parse(raw);
      executeMove(src, { locType: destType, index: destIdx });
    } catch {
      setSelectedSource(null);
    }
  };

  const handleChangeTheme = () => {
    const nextTheme = pickRandomTheme('freecell', customizations.theme);
    persistCustomizations({ theme: nextTheme });
    sound.playPowerup?.();
  };

  const isSourceHinted = (locType, index, cardIndex = undefined) => {
    if (!hintMove) return false;
    if (hintMove.src.locType !== locType || hintMove.src.index !== index) return false;
    if (locType === 'cascade' && cardIndex !== undefined) {
      return cardIndex >= hintMove.src.cardIndex;
    }
    return true;
  };

  const isDestHinted = (locType, index) => {
    if (!hintMove) return false;
    return hintMove.dest.locType === locType && hintMove.dest.index === index;
  };

  if (showCollection) {
    return (
      <FreeCellCollection
        onClose={() => setShowCollection(false)}
        currentSelections={customizations}
        onSelect={(category, id) => {
          persistCustomizations({ [category]: id });
          setShowCollection(false);
          if (category === 'difficulty' && gameState === 'playing') {
            startNewGame(id);
          }
        }}
      />
    );
  }

  const totalFoundations = getFoundationTotal(board.foundations);
  const progressRatio = victoryPhase > 0 ? 1 : totalFoundations / activeMode.totalCards;
  const themeClass = `freecell--theme-${VALID_THEMES.has(customizations.theme) ? customizations.theme : 'classic'}`;

  return (
    <>
      {showIntro && !isIntermission && (
        <GameIntro
          gameName="FREECELL"
          icon="🃏"
          colors={['#c21807', '#1a1a1a', '#ffffff']}
          particleType="cards"
          onComplete={(isRand) => {
            setShowIntro(false);
            const activeRand = isRand || isRandomThemeEnabled('freecell');
            setRandomThemeEnabled('freecell', activeRand);
            if (activeRand) {
              persistCustomizations({ theme: pickRandomTheme('freecell', customizations.theme) });
            }
          }}
        />
      )}

      <div className={`freecell ${themeClass}`}>
        {!isIntermission && (
          <GameHeader
            key={randomThemeActive ? 'fc-rand' : 'fc-fixed'}
            title="FREECELL"
            subtitle={gameState === 'playing' ? `${activeMode.icon} ${activeMode.fullName}` : '4 cases libres · 4 modes'}
            gameId="freecell"
            onLaunchIntermission={onLaunchIntermission || onIntermissionRequest}
            onChangeTheme={handleChangeTheme}
            onBack={handleBackWithConfirm}
            onRestart={gameState === 'playing' ? () => startNewGame(activeModeId) : undefined}
            onUndo={gameState === 'playing' ? undoMove : undefined}
            onHint={gameState === 'playing' && activeMode.allowHint ? handleRequestHint : undefined}
            onShop={() => setShowCollection(true)}
            undoDisabled={history.length === 0}
            showBgmToggle={false}
            centerContent={
              gameState === 'playing' ? (
                <div className="freecell__hud">
                  <span className="freecell__hud-pill">
                    Coups : <strong className="freecell__hud-value">{moves}</strong>
                  </span>
                  <span className="freecell__hud-pill">
                    Fondations : <strong className="freecell__hud-value">{totalFoundations}/{activeMode.totalCards}</strong>
                  </span>
                </div>
              ) : null
            }
            extraControls={
              gameState === 'playing' ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setGameState('menu');
                  }}
                  className="freecell__header-btn"
                  title="Choisir un autre mode FreeCell"
                >
                  📋 Modes
                </button>
              ) : null
            }
          />
        )}

        {isIntermission && gameState === 'playing' && (
          <IntermissionHeader
            instructionText={`Triez les ${activeMode.totalCards} cartes pour retourner au jeu principal.`}
            onRestart={() => startNewGame(activeModeId)}
            onOtherGame={onIntermissionRequest}
            onSkip={() => onIntermissionComplete?.(false)}
            replaySame={replaySameIntermission}
            onToggleReplaySame={onToggleReplaySameIntermission}
            progress={progressRatio}
            extraControls={
              <button
                type="button"
                onClick={undoMove}
                disabled={history.length === 0}
                className={`entract-header-btn freecell__intermission-undo ${
                  history.length === 0 ? 'freecell__intermission-undo--disabled' : ''
                }`}
              >
                ↩️ Annuler
              </button>
            }
          />
        )}

        {gameState === 'menu' && !isIntermission && (
          <section className="freecell__menu" aria-label="Sélection du mode FreeCell">
            <div className="freecell__menu-hero">
              <div className="freecell__menu-icon" aria-hidden="true">🃏</div>
              <h2 className="freecell__menu-title">Choisissez votre mode FreeCell</h2>
              <p className="freecell__menu-subtitle">
                Tous les modes disposent de <strong>4 cases libres</strong>. Empilez les cartes en
                ordre décroissant et complétez les 4 fondations de l’As vers la carte la plus haute.
              </p>
            </div>

            <div className="freecell__mode-grid" role="radiogroup" aria-label="Niveaux de difficulté FreeCell">
              {FREECELL_MODE_LIST.map((mode) => {
                const isSelected = customizations.difficulty === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      sound.playClick();
                      persistCustomizations({ difficulty: mode.id });
                    }}
                    className={`freecell__mode-card ${isSelected ? 'freecell__mode-card--active' : ''}`}
                  >
                    <div className="freecell__mode-header">
                      <span className="freecell__mode-title">
                        <span aria-hidden="true">{mode.icon}</span>
                        <span>{mode.name}</span>
                      </span>
                      <span className="freecell__mode-badge">{mode.badge}</span>
                    </div>
                    <p className="freecell__mode-desc">{mode.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="freecell__menu-options">
              <button
                type="button"
                disabled={!activeMode.allowAutoFoundation}
                aria-pressed={effectiveAutoFoundation}
                onClick={() => {
                  sound.playClick();
                  persistCustomizations({ autoFoundation: !customizations.autoFoundation });
                }}
                className={`freecell__toggle-btn ${effectiveAutoFoundation ? 'freecell__toggle-btn--active' : ''}`}
              >
                <span>✨ Auto-montée sûre :</span>
                <strong>
                  {!activeMode.allowAutoFoundation
                    ? 'Désactivée (Expert)'
                    : customizations.autoFoundation
                      ? 'Activée'
                      : 'Désactivée'}
                </strong>
              </button>
            </div>

            <button
              type="button"
              onClick={() => startNewGame(customizations.difficulty)}
              className="freecell__start-btn"
            >
              Lancer — {activeMode.fullName}
            </button>
          </section>
        )}

        {gameState === 'playing' && (
          <div className="freecell__stage">
            <div
              className="freecell__board"
              onClick={() => setSelectedSource(null)}
            >
              {/* Ligne supérieure : 4 Cases Libres + 4 Fondations */}
              <div className="freecell__top-row">
                <div className="freecell__zone">
                  <span className="freecell__zone-label">Cases libres ({FREE_CELL_COUNT})</span>
                  <div className="freecell__slots">
                    {board.freeCells.map((card, i) => {
                      const isSel = selectedSource?.locType === 'freecell' && selectedSource.index === i;
                      const isHint = isSourceHinted('freecell', i) || isDestHinted('freecell', i);
                      return (
                        <div key={`fc-${i}`} className="freecell__slot-cell">
                          {card ? (
                            <PlayingCard
                              card={card}
                              selected={isSel}
                              hint={isHint}
                              draggable
                              onClick={(e) => handleCardInteract(e, card, 'freecell', i)}
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                handleQuickMove({ locType: 'freecell', index: i });
                              }}
                              onDragStart={(e) => handleDragStart(e, 'freecell', i)}
                              onDragEnd={() => setSelectedSource(null)}
                            />
                          ) : (
                            <button
                              type="button"
                              aria-label={`Case libre ${i + 1} vide`}
                              className={`freecell__slot freecell__slot--freecell ${
                                isDestHinted('freecell', i) ? 'freecell__slot--hint' : ''
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSlotOrCardClick('freecell', i);
                              }}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => handleDrop(e, 'freecell', i)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="freecell__zone">
                  <span className="freecell__zone-label">Fondations (As → {activeMode.maxRank === 8 ? '8' : 'Roi'})</span>
                  <div className="freecell__slots">
                    {SUITS.map((suit) => {
                      const currentRank = board.foundations[suit.id];
                      const topCard = currentRank > 0
                        ? {
                            id: `fd-${suit.id}-${currentRank}`,
                            suit: suit.id,
                            suitKey: suit.key,
                            tone: suit.tone,
                            rankLabel: RANKS_52[currentRank - 1],
                            rankValue: currentRank,
                            isJoker: false
                          }
                        : null;
                      const isHint = isDestHinted('foundation', suit.id);

                      return (
                        <div key={`fd-${suit.id}`} className="freecell__slot-cell">
                          {topCard ? (
                            <PlayingCard
                              card={topCard}
                              hint={isHint}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSlotOrCardClick('foundation', suit.id);
                              }}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => handleDrop(e, 'foundation', suit.id)}
                            />
                          ) : (
                            <button
                              type="button"
                              aria-label={`Fondation ${suit.labelFr} vide`}
                              className={`freecell__slot freecell__slot--foundation ${
                                suit.tone === 'red' ? 'freecell__slot--foundation-red' : ''
                              } ${isHint ? 'freecell__slot--hint' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSlotOrCardClick('foundation', suit.id);
                              }}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => handleDrop(e, 'foundation', suit.id)}
                            >
                              <span aria-hidden="true">{suit.id}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 8 Cascades */}
              <div className="freecell__cascades">
                {board.cascades.map((cascade, colIndex) => {
                  const isDestColHint = isDestHinted('cascade', colIndex);
                  return (
                    <div
                      key={`col-${colIndex}`}
                      className="freecell__cascade"
                      style={{ '--fc-card-count': cascade.length }}
                    >
                      {cascade.length === 0 ? (
                        <button
                          type="button"
                          aria-label={`Colonne ${colIndex + 1} vide`}
                          className={`freecell__slot freecell__slot--cascade ${
                            isDestColHint ? 'freecell__slot--hint' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSlotOrCardClick('cascade', colIndex);
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => handleDrop(e, 'cascade', colIndex)}
                        />
                      ) : (
                        cascade.map((card, cardIndex) => {
                          const isTail = cardIndex === cascade.length - 1;
                          const canSelect = isSelectableInCascade(board, colIndex, cardIndex, activeModeId);
                          const isSelected =
                            selectedSource?.locType === 'cascade' &&
                            selectedSource.index === colIndex &&
                            cardIndex >= selectedSource.cardIndex;
                          const isHinted =
                            isSourceHinted('cascade', colIndex, cardIndex) ||
                            (isTail && isDestColHint);

                          return (
                            <div
                              key={card.id}
                              className={`freecell__cascade-item ${
                                cardIndex > 0 ? 'freecell__cascade-item--stacked' : ''
                              }`}
                              style={{ '--fc-card-index': cardIndex }}
                            >
                              <PlayingCard
                                card={card}
                                selected={isSelected}
                                hint={isHinted}
                                draggable={canSelect}
                                onClick={(e) => handleCardInteract(e, card, 'cascade', colIndex, cardIndex)}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  if (isTail) {
                                    handleQuickMove({ locType: 'cascade', index: colIndex, cardIndex });
                                  }
                                }}
                                onDragStart={(e) => handleDragStart(e, 'cascade', colIndex, cardIndex)}
                                onDragEnd={() => setSelectedSource(null)}
                                onDragOver={(e) => {
                                  if (isTail) e.preventDefault();
                                }}
                                onDrop={(e) => {
                                  if (isTail) handleDrop(e, 'cascade', colIndex);
                                }}
                              />
                            </div>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="freecell__status-bar" aria-live="polite">
                <span className="freecell__status-message">{statusMessage}</span>
                <span className="freecell__status-tip">
                  Astuce : double-clic ou glisser-déposer · séquences déplaçables selon vos cases libres
                </span>
              </div>
            </div>
          </div>
        )}

        <GameVictoryOverlay
          isOpen={victoryPhase > 0}
          gameKey="freecell"
          score={Math.max(1000 - moves * 5, 100)}
          title="ROYAL !"
          badgeIcon="👑"
          subtitle={`Mode ${activeMode.fullName} réussi ! Toutes les suites sont complétées.`}
          stats={[
            { label: 'Mode', value: activeMode.name, color: '#38bdf8' },
            { label: 'Coups', value: moves, color: '#f59e0b' }
          ]}
          onRestart={() => startNewGame(activeModeId)}
          restartText="🔄 Rejouer"
          onContinue={() => startNewGame(activeModeId)}
          continueText="Nouvelle Partie"
          onBack={onBack || (() => setGameState('menu'))}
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
