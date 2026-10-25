import React from 'react';
import { createPortal } from 'react-dom';

/**
 * FloatingPiece - Rendu haute performance de la pièce traînée via React Portal
 * Piloté à 100% par les variables CSS --drag-x et --drag-y pour éliminer
 * tout re-render React et supprimer tout conflit de réconciliation DOM.
 */
export default function FloatingPiece({ activeDrag }) {
  if (!activeDrag || typeof document === 'undefined') return null;

  return createPortal(
    <div
      id="blockfantasy-floating-piece"
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        transform: 'translate3d(var(--drag-x, -9999px), var(--drag-y, -9999px), 0) scale(1.04)',
        willChange: 'transform',
        pointerEvents: 'none',
        zIndex: 999999,
        // Ombre CSS directe matérielle (sans filtre drop-shadow GPU lourd)
        boxShadow: `0 14px 28px rgba(0, 0, 0, 0.55), 0 0 16px ${activeDrag.color}66`
      }}
    >
      {activeDrag.matrix.map((row, rIdx) => (
        <div key={rIdx} style={{ display: 'flex' }}>
          {row.map((val, cIdx) => (
            <div
              key={cIdx}
              style={{
                width: `${activeDrag.cellWidth - 3}px`,
                height: `${activeDrag.cellWidth - 3}px`,
                margin: '1.5px',
                borderRadius: '4px',
                backgroundColor: val === 1 ? activeDrag.color : 'transparent',
                border: val === 1 ? '1.5px solid rgba(255,255,255,0.75)' : 'none',
                boxShadow: val === 1 ? `0 0 10px ${activeDrag.color}, inset 0 0 5px rgba(255,255,255,0.6)` : 'none',
                opacity: val === 1 ? 1 : 0
              }}
            />
          ))}
        </div>
      ))}
    </div>,
    document.body
  );
}
