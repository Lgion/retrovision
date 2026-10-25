import React from 'react';

/**
 * BlockShelf - Présentoir des 3 pièces à placer
 * Déclenche le drag & drop via PointerEvents unifiés.
 */
export default function BlockShelf({
  shelfBlocks,
  activeTheme,
  isRotationMode,
  activeDragIndex,
  onPointerDownBlock
}) {
  const getShelfStyles = () => {
    switch (activeTheme) {
      case 'wood':
        return {
          border: '4px solid #3d2417',
          background: 'rgba(0,0,0,0.3)',
          boxShadow: 'inset 0 4px 8px rgba(0,0,0,0.5)'
        };
      case 'jewel':
        return {
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'rgba(255,255,255,0.05)',
          backdropFilter: 'blur(4px)'
        };
      default:
        return {
          border: '2px dashed rgba(57, 255, 20, 0.4)',
          background: 'rgba(57, 255, 20, 0.05)',
          boxShadow: 'inset 0 0 10px rgba(57,255,20,0.1)'
        };
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-around',
        alignItems: 'center',
        width: '100%',
        maxWidth: '440px',
        height: '72px',
        margin: '2px auto',
        borderRadius: '12px',
        padding: '3px',
        boxSizing: 'border-box',
        touchAction: 'none',
        ...getShelfStyles()
      }}
    >
      {shelfBlocks.map((block, index) => {
        if (!block) {
          return (
            <div
              key={index}
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                width: '66px',
                height: '66px'
              }}
            />
          );
        }

        const isDragged = activeDragIndex === index;

        return (
          <div
            key={index}
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              width: '66px',
              height: '66px',
              opacity: isDragged ? 0 : 1,
              cursor: isRotationMode ? 'pointer' : 'grab',
              touchAction: 'none',
              userSelect: 'none'
            }}
            onPointerDown={(e) => onPointerDownBlock(e, block, index)}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                transform: 'scale(0.88)',
                transition: 'transform 0.15s ease',
                pointerEvents: 'none',
                animation: isRotationMode ? 'wobble 1.5s infinite ease-in-out' : 'none',
                filter: isRotationMode ? 'drop-shadow(0 0 6px #39FF14)' : 'none'
              }}
            >
              {block.matrix.map((row, rIdx) => (
                <div key={rIdx} style={{ display: 'flex' }}>
                  {row.map((val, cIdx) => (
                    <div
                      key={cIdx}
                      style={{
                        width: '20px',
                        height: '20px',
                        margin: '1.5px',
                        borderRadius: '3px',
                        backgroundColor: val === 1 ? block.color : 'transparent',
                        border: val === 1 ? '1px solid rgba(255,255,255,0.3)' : 'none',
                        boxShadow: val === 1 && activeTheme === 'fantasy' ? `0 0 6px ${block.color}` : 'none'
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
