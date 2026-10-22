import React from 'react';
import { sound } from '../utils/sound';

export default function IntermissionHeader({
  instructionText = "Relevez le défi pour retourner au jeu principal.",
  onRestart,
  onOtherGame,
  onSkip,
  replaySame = false,
  onToggleReplaySame,
  extraControls,
  progress = null,
  showCTA = false
}) {
  return (
    <>
      <style>{`
        .entract-header-container {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 10px 14px;
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          border: 1px solid rgba(59, 130, 246, 0.35);
          border-radius: 14px;
          margin-bottom: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
          width: 100%;
          box-sizing: border-box;
        }

        .entract-top-row {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
        }

        .entract-badge {
          background: rgba(59, 130, 246, 0.2);
          border: 1px solid rgba(59, 130, 246, 0.4);
          color: #60a5fa;
          padding: 3px 10px;
          border-radius: 10px;
          font-size: 0.78rem;
          font-weight: 800;
          letter-spacing: 0.5px;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .entract-instruction {
          font-size: 0.86rem;
          color: #e2e8f0;
          font-weight: 600;
          line-height: 1.3;
          flex: 1;
        }

        .entract-actions-row {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
        }

        .entract-btn {
          flex: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          padding: 7px 6px;
          border-radius: 8px;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          transition: all 0.15s ease;
          user-select: none;
          outline: none;
          box-sizing: border-box;
        }

        .entract-btn:active {
          transform: scale(0.96);
        }

        .entract-btn-restart {
          background: rgba(16, 185, 129, 0.2);
          color: #34d399;
          border: 1px solid rgba(16, 185, 129, 0.5);
          box-shadow: 0 0 10px rgba(16, 185, 129, 0.15);
        }

        .entract-btn-restart:hover {
          background: rgba(16, 185, 129, 0.3);
        }

        .entract-btn-other {
          background: rgba(59, 130, 246, 0.2);
          color: #60a5fa;
          border: 1px solid rgba(59, 130, 246, 0.45);
          box-shadow: 0 0 10px rgba(59, 130, 246, 0.15);
        }

        .entract-btn-other:hover {
          background: rgba(59, 130, 246, 0.3);
        }

        .entract-btn-skip {
          background: rgba(239, 68, 68, 0.2);
          color: #f87171;
          border: 1px solid rgba(239, 68, 68, 0.45);
          box-shadow: 0 0 10px rgba(239, 68, 68, 0.15);
        }

        .entract-btn-skip:hover {
          background: rgba(239, 68, 68, 0.3);
        }


      `}</style>

      {/* --- STANDARDIZED COMPACT HEADER (2 ROWS, IDENTICAL ACROSS ALL 12 GAMES) --- */}
      <div className="entract-header-container">
        {/* Row 1: Badge & Instruction text */}
        <div className="entract-top-row">
          <span className="entract-badge">🎬 ENTRACTE</span>
          <span className="entract-instruction">{instructionText}</span>
        </div>

        {/* Row 2: 3 Compact Actions (Relancer, Jeu aléatoire, Passer l'entracte) */}
        <div className="entract-actions-row">
          {onRestart && (
            <button
              onClick={() => {
                sound.playClick();
                onRestart();
              }}
              className="entract-btn entract-btn-restart"
              title="Relancer cette partie d'entracte"
            >
              <span>🔄</span> Relancer
            </button>
          )}

          {onOtherGame && (
            <button
              onClick={() => {
                sound.playClick();
                onOtherGame();
              }}
              className="entract-btn entract-btn-other"
              title="Lancer immédiatement un autre jeu d'entracte au hasard"
            >
              <span>🎲</span> Jeu aléatoire
            </button>
          )}

          {onSkip && (
            <button
              onClick={() => {
                sound.playClick();
                onSkip();
              }}
              className="entract-btn entract-btn-skip"
              title="Passer cette entracte et reprendre le jeu principal"
            >
              <span>Passer</span> ⏭
            </button>
          )}

          {extraControls}
        </div>
      </div>
    </>
  );
}
