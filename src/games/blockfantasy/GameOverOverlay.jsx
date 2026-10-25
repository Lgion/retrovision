import React from 'react';

/**
 * GameOverOverlay - Écran de fin / Blocage sans scroll
 * Rendu directement par-dessus la grille (position: absolute; inset: 0),
 * il n'ajoute AUCUNE hauteur verticale à la page et évite tout défilement.
 */
export default function GameOverOverlay({
  score,
  highScore,
  hammerUsages,
  rerollUsages,
  rotationUsages,
  jokerUsages,
  hasUndo,
  onUseHammer,
  onUseReroll,
  onUseRotation,
  onUseJoker,
  onUndo,
  onRestart
}) {
  const hasPowers = hammerUsages > 0 || rerollUsages > 0 || rotationUsages > 0 || jokerUsages > 0 || hasUndo;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(9, 7, 20, 0.88)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 35,
        borderRadius: '10px',
        padding: '14px',
        boxSizing: 'border-box',
        textAlign: 'center',
        animation: 'fadeIn 0.25s ease'
      }}
    >
      <div
        style={{
          fontSize: '11px',
          fontWeight: '900',
          letterSpacing: '0.14em',
          color: '#F43F5E',
          textTransform: 'uppercase',
          marginBottom: '2px'
        }}
      >
        ⚠️ Plus aucun coup possible
      </div>

      <h2
        style={{
          fontSize: 'clamp(20px, 5.5vw, 25px)',
          fontWeight: '900',
          fontFamily: 'Orbitron, sans-serif',
          color: '#ffffff',
          margin: '0 0 8px 0',
          textShadow: '0 0 20px rgba(244, 63, 94, 0.85), 0 2px 4px #000'
        }}
      >
        AUCUN EMPLACEMENT
      </h2>

      <div style={{ display: 'flex', gap: '14px', marginBottom: '12px', alignItems: 'center' }}>
        <div style={{ fontSize: '12px', color: '#94a3b8' }}>
          Score : <strong style={{ color: '#39FF14', fontSize: '15px' }}>{score}</strong>
        </div>
        {highScore > 0 && (
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            Record : <strong style={{ color: '#FACC15', fontSize: '15px' }}>{highScore}</strong>
          </div>
        )}
      </div>

      {hasPowers && (
        <div style={{ width: '100%', maxWidth: '330px', marginBottom: '12px' }}>
          <div style={{ fontSize: '10.5px', color: '#cbd5e1', fontWeight: '700', marginBottom: '6px' }}>
            🪄 Sauvetages disponibles pour continuer :
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {hammerUsages > 0 && (
              <button
                type="button"
                onClick={onUseHammer}
                className="retro-btn pulse-glow"
                style={{
                  padding: '7px 6px',
                  fontSize: '20px',
                  fontWeight: '800',
                  color: '#F43F5E',
                  background: 'rgba(244, 63, 94, 0.22)',
                  borderColor: '#F43F5E',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                🔨 Marteau ({hammerUsages})
              </button>
            )}

            {rerollUsages > 0 && (
              <button
                type="button"
                onClick={onUseReroll}
                className="retro-btn pulse-glow"
                style={{
                  padding: '7px 6px',
                  fontSize: '11.5px',
                  fontWeight: '800',
                  color: '#60A5FA',
                  background: 'rgba(59, 130, 246, 0.22)',
                  borderColor: '#3B82F6',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                🎲 Relancer ({rerollUsages})
              </button>
            )}

            {rotationUsages > 0 && (
              <button
                type="button"
                onClick={onUseRotation}
                className="retro-btn"
                style={{
                  padding: '7px 6px',
                  fontSize: '11.5px',
                  fontWeight: '800',
                  color: '#34D399',
                  background: 'rgba(16, 185, 129, 0.22)',
                  borderColor: '#10B981',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                🔁 Pivoter ({rotationUsages})
              </button>
            )}

            {jokerUsages > 0 && (
              <button
                type="button"
                onClick={onUseJoker}
                className="retro-btn"
                style={{
                  padding: '7px 6px',
                  fontSize: '11.5px',
                  fontWeight: '800',
                  color: '#FACC15',
                  background: 'rgba(250, 204, 21, 0.22)',
                  borderColor: '#FACC15',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                🪄 Joker ({jokerUsages})
              </button>
            )}

            {hasUndo && (
              <button
                type="button"
                onClick={onUndo}
                className="retro-btn"
                style={{
                  padding: '7px 6px',
                  fontSize: '11.5px',
                  fontWeight: '800',
                  color: '#C084FC',
                  background: 'rgba(168, 85, 247, 0.22)',
                  borderColor: '#A855F7',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  gridColumn: 'span 2'
                }}
              >
                ↩️ Annuler dernier coup
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bouton Rejouer / Recommencer toujours accessible instantanément sans scroll */}
      <button
        type="button"
        onClick={onRestart}
        className="retro-btn pulse-glow"
        style={{
          width: '100%',
          maxWidth: '240px',
          padding: '10px 18px',
          fontSize: '13px',
          fontWeight: '900',
          fontFamily: 'Orbitron, sans-serif',
          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
          borderColor: '#38bdf8',
          color: '#ffffff',
          borderRadius: '10px',
          cursor: 'pointer',
          boxShadow: '0 4px 16px rgba(2, 132, 199, 0.45)'
        }}
      >
        🔄 Nouvelle Partie
      </button>
    </div>
  );
}
