import React from 'react';

/**
 * PowerupsBar (.blazer_options)
 * Barre d'actions de sauvetage et pouvoirs spéciaux, positionnée en bas de l'écran
 * pour une ergonomie optimale au pouce sur mobile et desktop.
 */
export default function PowerupsBar({
  hammerUsages,
  rerollUsages,
  rotationUsages,
  jokerUsages,
  lastMove,
  isHammerMode,
  isRotationMode,
  onHammer,
  onReroll,
  onRotate,
  onJoker,
  onUndo,
  disabled
}) {
  return (
    <div
      className="blazer_options"
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '8px',
        width: '100%',
        maxWidth: '420px',
        margin: '4px auto 0 auto',
        padding: '4px 10px',
        background: 'rgba(15, 23, 42, 0.75)',
        borderRadius: '12px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        boxSizing: 'border-box'
      }}
    >
      <button
        type="button"
        onClick={onHammer}
        disabled={hammerUsages <= 0 || disabled}
        className={`retro-btn compact-action-btn ${isHammerMode ? 'hammer-active pulse-glow' : ''}`}
        style={{
          borderColor: isHammerMode ? '#F43F5E' : 'rgba(59, 130, 246, 0.55)',
          opacity: hammerUsages <= 0 || disabled ? 0.35 : 1,
          position: 'relative'
        }}
        title="Marteau Céleste : Détruire une tuile bloquante"
        aria-label="Marteau Céleste"
      >
        🔨 <span style={compactBadgeStyle}>{hammerUsages}</span>
      </button>

      <button
        type="button"
        onClick={onReroll}
        disabled={rerollUsages <= 0 || disabled}
        className="retro-btn compact-action-btn"
        style={{
          opacity: rerollUsages <= 0 || disabled ? 0.35 : 1,
          borderColor: 'rgba(59, 130, 246, 0.55)',
          position: 'relative'
        }}
        title="Relancer les 3 pièces"
        aria-label="Relancer les pièces"
      >
        🎲 <span style={compactBadgeStyle}>{rerollUsages}</span>
      </button>

      <button
        type="button"
        onClick={onRotate}
        disabled={rotationUsages <= 0 || disabled}
        className={`retro-btn compact-action-btn ${isRotationMode ? 'pulse-glow' : ''}`}
        style={{
          opacity: rotationUsages <= 0 || disabled ? 0.35 : 1,
          borderColor: isRotationMode ? '#39FF14' : 'rgba(59, 130, 246, 0.55)',
          position: 'relative'
        }}
        title="Pivoter une pièce du présentoir"
        aria-label="Pivoter une pièce"
      >
        {isRotationMode ? '✅' : '🔁'} <span style={compactBadgeStyle}>{rotationUsages}</span>
      </button>

      <button
        type="button"
        onClick={onJoker}
        disabled={jokerUsages <= 0 || disabled}
        className="retro-btn compact-action-btn"
        style={{
          borderColor: '#FACC15',
          opacity: jokerUsages <= 0 || disabled ? 0.35 : 1,
          position: 'relative'
        }}
        title="Baguette Joker 1x1"
        aria-label="Baguette Joker"
      >
        🪄 <span style={{ ...compactBadgeStyle, background: '#FACC15' }}>{jokerUsages}</span>
      </button>

      <button
        type="button"
        onClick={onUndo}
        disabled={!lastMove || disabled}
        className="retro-btn compact-action-btn"
        style={{
          opacity: !lastMove || disabled ? 0.35 : 1,
          borderColor: 'rgba(168, 85, 247, 0.55)'
        }}
        title="Annuler le dernier coup"
        aria-label="Annuler le dernier coup"
      >
        ↩️
      </button>
    </div>
  );
}

const compactBadgeStyle = {
  position: 'absolute',
  top: '-5px',
  right: '-5px',
  background: '#39FF14',
  color: '#000',
  fontSize: '9px',
  fontWeight: '900',
  padding: '1px 5px',
  borderRadius: '10px',
  border: '1px solid #0f172a',
  fontFamily: 'system-ui, -apple-system, sans-serif'
};
