import React from 'react';
import GameOverOverlay from './GameOverOverlay';

/**
 * BlockGrid - Plateau de jeu quadrillé
 * Gère l'affichage des cellules, des rayons d'anticipation,
 * des particules d'impact et de l'overlay de sauvetage en cas de blocage.
 */
function CellItem({
  cell,
  index,
  theme,
  isGhost,
  isValidDragHover,
  activeDragColor,
  isAnticipating,
  isHammerMode,
  onCellClick
}) {
  let content = null;
  let cellStyle = {};

  if (cell) {
    cellStyle = {
      backgroundColor: cell.color,
      border: '1px solid rgba(255, 255, 255, 0.3)',
      boxShadow: theme === 'fantasy' ? `0 0 8px ${cell.color}aa, inset 0 0 4px rgba(255,255,255,0.6)` : 'none'
    };

    if (cell.isStone) {
      content = '🧱';
      cellStyle.backgroundColor = '#475569';
    } else if (cell.isIce) {
      content = '❄️';
      cellStyle.backgroundColor = '#0284c7';
    } else if (cell.isGold) {
      content = '✨';
      cellStyle.backgroundColor = '#f59e0b';
    }
  } else {
    cellStyle = {
      border: theme === 'wood' ? '1px solid rgba(0, 0, 0, 0.4)' : theme === 'jewel' ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(57, 255, 20, 0.15)',
      backgroundColor: theme === 'wood' ? 'rgba(0, 0, 0, 0.25)' : theme === 'jewel' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(57, 255, 20, 0.03)'
    };
  }

  if (isGhost && isValidDragHover && activeDragColor) {
    cellStyle = {
      ...cellStyle,
      backgroundColor: activeDragColor,
      opacity: 0.68,
      border: '1.5px solid #ffffff',
      boxShadow: `0 0 10px ${activeDragColor}`,
      transform: 'scale(0.96)'
    };
  }

  return (
    <div
      className={`grid-cell ${isHammerMode && cell ? 'hammer-target' : ''} ${isAnticipating ? 'anticipating' : ''}`}
      style={{
        ...cellStyle,
        position: 'relative',
        overflow: 'hidden',
        ...(isAnticipating ? {
          border: '2px solid #FFFFFF',
          boxShadow: '0 0 14px rgba(250, 204, 21, 0.95), inset 0 0 8px #FFFFFF',
          transform: 'scale(1.04)',
          zIndex: 10
        } : {})
      }}
      onClick={() => onCellClick(index)}
    >
      {content}
      {isAnticipating && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(250, 204, 21, 0.85) 50%, rgba(255, 255, 255, 0.9) 100%)',
            animation: 'anticipateGlowBeam 0.35s infinite alternate',
            borderRadius: '3px',
            zIndex: 2
          }}
        />
      )}
    </div>
  );
}

const MemoizedCellItem = React.memo(CellItem);

export default function BlockGrid({
  gridRef,
  board,
  gridSize,
  theme,
  isFeverActive,
  ghostCells,
  anticipateClearCells,
  anticipateRows,
  anticipateCols,
  isValidDragHover,
  activeDragColor,
  isHammerMode,
  onCellClick,
  particles,
  floatingScores,
  shakeBoard,
  gameOver,
  gameOverProps
}) {
  const getGridStyles = () => {
    switch (theme) {
      case 'wood':
        return {
          border: '8px solid #3d2417',
          borderRadius: '12px',
          boxShadow: '0 6px 12px rgba(0,0,0,0.6)',
          backgroundColor: '#2e1c10'
        };
      case 'jewel':
        return {
          border: '2.5px solid rgba(255,255,255,0.18)',
          borderRadius: '14px',
          boxShadow: '0 8px 24px rgba(255,255,255,0.05)',
          backgroundColor: 'rgba(255,255,255,0.02)'
        };
      default:
        return {
          border: isFeverActive ? '3px solid #F59E0B' : '3px solid #39FF14',
          borderRadius: '10px',
          boxShadow: isFeverActive ? '0 0 24px rgba(245, 158, 11, 0.6)' : '0 0 16px rgba(57, 255, 20, 0.3)',
          backgroundColor: 'rgba(0,0,0,0.35)'
        };
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%', margin: '2px 0 6px 0' }}>
      <div
        ref={gridRef}
        className={`grid-board ${shakeBoard ? 'screen-shake' : ''}`}
        style={{
          position: 'relative',
          display: 'grid',
          gap: '3px',
          width: '100%',
          aspectRatio: '1 / 1',
          padding: '6px',
          boxSizing: 'border-box',
          overflow: 'hidden',
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gridTemplateRows: `repeat(${gridSize}, 1fr)`,
          ...getGridStyles()
        }}
      >
        {board.map((cell, idx) => (
          <MemoizedCellItem
            key={idx}
            cell={cell}
            index={idx}
            theme={theme}
            isGhost={ghostCells.includes(idx)}
            isValidDragHover={isValidDragHover}
            activeDragColor={activeDragColor}
            isAnticipating={anticipateClearCells.includes(idx)}
            isHammerMode={isHammerMode}
            onCellClick={onCellClick}
          />
        ))}

        {/* Lignes anticipées lumineuses */}
        {anticipateRows.map(r => (
          <div
            key={`anticipate-row-${r}`}
            style={{
              position: 'absolute',
              left: 0,
              top: `${(r / gridSize) * 100}%`,
              width: '100%',
              height: `${(1 / gridSize) * 100}%`,
              pointerEvents: 'none',
              background: 'linear-gradient(90deg, rgba(250,204,21,0.2) 0%, rgba(255,255,255,0.6) 50%, rgba(250,204,21,0.2) 100%)',
              boxShadow: '0 0 16px rgba(250,204,21,0.9)',
              animation: 'anticipateGlowBeam 0.35s infinite alternate',
              zIndex: 8,
              borderRadius: '4px'
            }}
          />
        ))}

        {/* Colonnes anticipées lumineuses */}
        {anticipateCols.map(c => (
          <div
            key={`anticipate-col-${c}`}
            style={{
              position: 'absolute',
              top: 0,
              left: `${(c / gridSize) * 100}%`,
              height: '100%',
              width: `${(1 / gridSize) * 100}%`,
              pointerEvents: 'none',
              background: 'linear-gradient(180deg, rgba(250,204,21,0.2) 0%, rgba(255,255,255,0.6) 50%, rgba(250,204,21,0.2) 100%)',
              boxShadow: '0 0 16px rgba(250,204,21,0.9)',
              animation: 'anticipateGlowBeam 0.35s infinite alternate',
              zIndex: 8,
              borderRadius: '4px'
            }}
          />
        ))}

        {/* Particules Zen */}
        {particles.map(p => (
          <div
            key={p.id}
            style={{
              position: 'absolute',
              left: p.x,
              top: p.y,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              borderRadius: '2px',
              opacity: p.alpha,
              pointerEvents: 'none',
              boxShadow: `0 0 6px ${p.color}`
            }}
          />
        ))}

        {/* Floating Scores */}
        {floatingScores.map(fs => (
          <div
            key={fs.id}
            style={{
              position: 'absolute',
              left: fs.x,
              top: fs.y,
              transform: 'translate(-50%, -100%)',
              color: fs.color || '#39FF14',
              fontSize: '18px',
              fontWeight: 'bold',
              textShadow: '0 0 8px #000, 0 0 10px rgba(0,0,0,0.8)',
              animation: 'floatUpScore 1.1s forwards',
              pointerEvents: 'none',
              zIndex: 20
            }}
          >
            {fs.text}
          </div>
        ))}

        {/* Écran de Fin / Blocage intégré (0 scroll !) */}
        {gameOver && (
          <GameOverOverlay
            score={gameOverProps.score}
            highScore={gameOverProps.highScore}
            hammerUsages={gameOverProps.hammerUsages}
            rerollUsages={gameOverProps.rerollUsages}
            rotationUsages={gameOverProps.rotationUsages}
            jokerUsages={gameOverProps.jokerUsages}
            hasUndo={gameOverProps.hasUndo}
            onUseHammer={gameOverProps.onUseHammer}
            onUseReroll={gameOverProps.onUseReroll}
            onUseRotation={gameOverProps.onUseRotation}
            onUseJoker={gameOverProps.onUseJoker}
            onUndo={gameOverProps.onUndo}
            onRestart={gameOverProps.onRestart}
          />
        )}
      </div>
    </div>
  );
}
