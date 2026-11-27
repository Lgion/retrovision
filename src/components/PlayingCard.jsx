import { getCardAriaLabel, getPipPositions } from '../utils/cards.js';
import './PlayingCard.css';

const COURT_ICONS = {
  J: '⚔️',
  Q: '👸',
  K: '🤴'
};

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
      return (
        <>
          <span className="playing-card__corner playing-card__corner--top" aria-hidden="true">
            <span className="playing-card__rank playing-card__rank--joker">★</span>
            <span className="playing-card__suit">🃏</span>
          </span>
          <span className="playing-card__center" aria-hidden="true">
            <span className="playing-card__joker-art">
              <span className="playing-card__joker-icon">🃏</span>
              <span className="playing-card__joker-title">JOKER</span>
            </span>
          </span>
          <span className="playing-card__corner playing-card__corner--bottom" aria-hidden="true">
            <span className="playing-card__rank playing-card__rank--joker">★</span>
            <span className="playing-card__suit">🃏</span>
          </span>
        </>
      );
    }

    const isCourt = card.rankLabel in COURT_ICONS;
    const pipPositions = isCourt ? [] : getPipPositions(card.rankLabel);
    const isAce = card.rankLabel === 'A';

    return (
      <>
        <span className="playing-card__corner playing-card__corner--top" aria-hidden="true">
          <span className="playing-card__rank">{card.rankLabel}</span>
          <span className="playing-card__suit">{card.suit}</span>
        </span>

        <span className="playing-card__center" aria-hidden="true">
          {isCourt ? (
            <span className="playing-card__court">
              <span className="playing-card__court-emoji">{COURT_ICONS[card.rankLabel]}</span>
              <span className="playing-card__court-label">{card.rankLabel}</span>
            </span>
          ) : (
            <span className="playing-card__pips">
              <span className="playing-card__compact-suit">{card.suit}</span>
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
                  {card.suit}
                </span>
              ))}
            </span>
          )}
        </span>

        <span className="playing-card__corner playing-card__corner--bottom" aria-hidden="true">
          <span className="playing-card__rank">{card.rankLabel}</span>
          <span className="playing-card__suit">{card.suit}</span>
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
