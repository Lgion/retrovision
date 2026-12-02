import { getCardAriaLabel, getPipPositions } from '../utils/cards.js';
import './PlayingCard.css';

const COURT_ICONS = {
  J: '⚔️',
  Q: '👸',
  K: '🤴'
};

/**
 * Icône SVG vectorielle ultra-lisible pour chaque famille de cartes (♥ ♦ ♣ ♠).
 * Évite les glyphes Unicode flous ou ambigus sur mobile Android/Samsung.
 */
export function SuitIcon({ suit, className = '' }) {
  if (suit === '♥') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`playing-card__suit-svg ${className}`.trim()}
        aria-hidden="true"
        focusable="false"
      >
        <path
          fill="currentColor"
          d="M12 21.6l-1.5-1.36C5.1 15.36 1.8 12.22 1.8 8.35 1.8 5.15 4.3 2.7 7.45 2.7c1.82 0 3.56.86 4.55 2.22 1-1.36 2.73-2.22 4.55-2.22 3.15 0 5.65 2.45 5.65 5.65 0 3.87-3.3 7.01-8.7 11.89L12 21.6z"
        />
      </svg>
    );
  }

  if (suit === '♦') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`playing-card__suit-svg ${className}`.trim()}
        aria-hidden="true"
        focusable="false"
      >
        <path fill="currentColor" d="M12 1.2L21.2 12L12 22.8L2.8 12Z" />
      </svg>
    );
  }

  if (suit === '♠') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`playing-card__suit-svg ${className}`.trim()}
        aria-hidden="true"
        focusable="false"
      >
        <path
          fill="currentColor"
          d="M12 1.6C9 5.9 2.4 9.9 2.4 14.5c0 2.9 2.2 5 5 5 1.55 0 2.9-.72 3.65-1.85-.2 1.85-.95 3.45-2.45 4.75h6.8c-1.5-1.3-2.25-2.9-2.45-4.75.75 1.13 2.1 1.85 3.65 1.85 2.8 0 5-2.1 5-5 0-4.6-6.6-8.6-9.6-12.9z"
        />
      </svg>
    );
  }

  if (suit === '♣') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`playing-card__suit-svg ${className}`.trim()}
        aria-hidden="true"
        focusable="false"
      >
        <circle fill="currentColor" cx="12" cy="7" r="4.6" />
        <circle fill="currentColor" cx="7.1" cy="13.5" r="4.5" />
        <circle fill="currentColor" cx="16.9" cy="13.5" r="4.5" />
        <path fill="currentColor" d="M12 11.2L8.4 22.2h7.2Z" />
      </svg>
    );
  }

  return null;
}

/**
 * Composant de carte à jouer partagé (architecture 100 % BEM + CSS externe).
 */
export default function PlayingCard({
  card = null,
  faceDown = false,
  selected = false,
  playable = false,
  dimmed = false,
  hint = false,
  compact = false,
  largeIndex = false,
  draggable = false,
  disabled = false,
  interactive = true,
  className = '',
  ariaLabel,
  onClick,
  onDoubleClick,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop
}) {
  const isJoker = Boolean(card && (card.isJoker || card.rankLabel === 'JOKER'));
  const toneClass = faceDown
    ? 'playing-card--face-down'
    : isJoker
      ? 'playing-card--joker'
      : card?.tone === 'red'
        ? 'playing-card--red'
        : 'playing-card--black';

  const classes = [
    'playing-card',
    'notranslate',
    toneClass,
    selected && 'playing-card--selected',
    playable && 'playing-card--playable',
    dimmed && 'playing-card--dimmed',
    hint && 'playing-card--hint',
    compact && 'playing-card--compact',
    largeIndex && 'playing-card--large-index',
    draggable && 'playing-card--draggable',
    !interactive && 'playing-card--static',
    className
  ]
    .filter(Boolean)
    .join(' ');

  const computedAriaLabel = ariaLabel || (faceDown ? 'Carte face cachée' : getCardAriaLabel(card));

  const renderFaceContent = () => {
    if (faceDown || !card) {
      return (
        <span className="playing-card__back" aria-hidden="true">
          <span className="playing-card__back-frame">
            <span className="playing-card__back-emblem">✦</span>
          </span>
        </span>
      );
    }

    if (isJoker) {
      if (largeIndex) {
        return (
          <>
            <span className="playing-card__top-strip" aria-hidden="true">
              <span className="playing-card__top-rank playing-card__rank--joker">★</span>
              <span className="playing-card__joker-title">JOKER</span>
            </span>
            <span className="playing-card__hero" aria-hidden="true">
              <span className="playing-card__joker-icon">🃏</span>
            </span>
          </>
        );
      }

      return (
        <>
          <span className="playing-card__corner playing-card__corner--top" aria-hidden="true">
            <span className="playing-card__rank playing-card__rank--joker">★</span>
            <span className="playing-card__suit playing-card__suit--joker">🃏</span>
          </span>
          <span className="playing-card__center" aria-hidden="true">
            <span className="playing-card__joker-art">
              <span className="playing-card__joker-icon">🃏</span>
              <span className="playing-card__joker-title">JOKER</span>
            </span>
          </span>
          <span className="playing-card__corner playing-card__corner--bottom" aria-hidden="true">
            <span className="playing-card__rank playing-card__rank--joker">★</span>
            <span className="playing-card__suit playing-card__suit--joker">🃏</span>
          </span>
        </>
      );
    }

    const isCourt = card.rankLabel in COURT_ICONS;

    // Mode haute lisibilité (8 Américain + rangées superposées à 50%) :
    // Bande supérieure ultra-lisible (rang + grosse icône SVG) + grand emblème central net
    if (largeIndex) {
      return (
        <>
          <span className="playing-card__top-strip" aria-hidden="true">
            <span className="playing-card__top-rank">{card.rankLabel}</span>
            <SuitIcon suit={card.suit} className="playing-card__top-suit" />
          </span>

          <span className="playing-card__hero" aria-hidden="true">
            {isCourt ? (
              <span className="playing-card__hero-court">
                <span className="playing-card__court-emoji">{COURT_ICONS[card.rankLabel]}</span>
                <SuitIcon suit={card.suit} className="playing-card__hero-suit playing-card__hero-suit--sub" />
              </span>
            ) : (
              <SuitIcon suit={card.suit} className="playing-card__hero-suit" />
            )}
          </span>
        </>
      );
    }

    const pipPositions = isCourt ? [] : getPipPositions(card.rankLabel);
    const isAce = card.rankLabel === 'A';

    return (
      <>
        <span className="playing-card__corner playing-card__corner--top" aria-hidden="true">
          <span className="playing-card__rank">{card.rankLabel}</span>
          <span className="playing-card__suit">
            <SuitIcon suit={card.suit} className="playing-card__corner-suit-svg" />
          </span>
        </span>

        <span className="playing-card__center" aria-hidden="true">
          {isCourt ? (
            <span className="playing-card__court">
              <span className="playing-card__court-emoji">{COURT_ICONS[card.rankLabel]}</span>
              <span className="playing-card__court-label">{card.rankLabel}</span>
            </span>
          ) : (
            <span className="playing-card__pips">
              <span className="playing-card__compact-suit">
                <SuitIcon suit={card.suit} className="playing-card__compact-suit-svg" />
              </span>
              {pipPositions.map((pos, idx) => (
                <span
                  key={idx}
                  className={[
                    'playing-card__pip',
                    pos.inverted && 'playing-card__pip--inverted',
                    isAce && 'playing-card__pip--ace'
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ '--pip-x': `${pos.x}%`, '--pip-y': `${pos.y}%` }}
                >
                  <SuitIcon suit={card.suit} className="playing-card__pip-svg" />
                </span>
              ))}
            </span>
          )}
        </span>

        <span className="playing-card__corner playing-card__corner--bottom" aria-hidden="true">
          <span className="playing-card__rank">{card.rankLabel}</span>
          <span className="playing-card__suit">
            <SuitIcon suit={card.suit} className="playing-card__corner-suit-svg" />
          </span>
        </span>
      </>
    );
  };

  if (!interactive) {
    return (
      <div
        className={classes}
        role="img"
        aria-label={computedAriaLabel}
        translate="no"
        onDragOver={onDragOver}
        onDrop={onDrop}
      >
        {renderFaceContent()}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      aria-label={computedAriaLabel}
      aria-pressed={selected ? true : undefined}
      disabled={disabled}
      draggable={draggable}
      translate="no"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {renderFaceContent()}
    </button>
  );
}
