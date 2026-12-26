import React from 'react';
import { Card, SUIT_COLOR, SUIT_SYMBOL, rankToLabel } from './types';

interface PlayingCardProps {
  card: Card;
  isTopCard: boolean;
  isMovable: boolean;
  isSelected: boolean;
  isHintSource: boolean;
  isHintTarget: boolean;
  isDragging?: boolean;
  style?: React.CSSProperties;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export const PlayingCard: React.FC<PlayingCardProps> = React.memo(
  ({
    card,
    isTopCard,
    isMovable,
    isSelected,
    isHintSource,
    isHintTarget,
    isDragging = false,
    style,
    onPointerDown,
    onClick,
  }) => {
    if (!card.faceUp) {
      return (
        <div
          className="sp-card sp-card--back"
          style={style}
          aria-hidden="true"
        >
          <div className="sp-card-back-pattern" />
        </div>
      );
    }

    const color = SUIT_COLOR[card.suit];
    const symbol = SUIT_SYMBOL[card.suit];
    const rank = rankToLabel(card.rank);

    const classes = [
      'sp-card',
      'sp-card--face',
      `sp-card--${color}`,
      isMovable ? 'sp-card--movable' : 'sp-card--locked',
      isSelected ? 'sp-card--selected' : '',
      isHintSource ? 'sp-card--hint-src' : '',
      isHintTarget ? 'sp-card--hint-dst' : '',
      isDragging ? 'sp-card--dragging-ghost' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        className={classes}
        style={style}
        onPointerDown={onPointerDown}
        onClick={onClick}
        role="button"
        tabIndex={isMovable ? 0 : -1}
        aria-label={`${symbol}${rank}`}
      >
        {/* Top readable strip — always visible even when stacked */}
        <div className="sp-card-header">
          <span className="sp-card-rank">{rank}</span>
          <span className="sp-card-suit-sm">{symbol}</span>
        </div>

        {/* Center large emblem — prominently visible on top card */}
        <div className={`sp-card-center ${isTopCard ? 'sp-card-center--visible' : ''}`}>
          <span className="sp-card-suit-lg">{symbol}</span>
        </div>
      </div>
    );
  }
);

PlayingCard.displayName = 'PlayingCard';
