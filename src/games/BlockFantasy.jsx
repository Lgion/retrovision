import React, { useState, useEffect, useRef } from 'react';
import { sound } from '../utils/sound';
import { getGameConfig, updateGameConfig } from '../utils/config';
import GameIntro from '../components/GameIntro';
import GameHeader from '../components/GameHeader';
import Boutique from '../components/Boutique';
import IntermissionHeader from '../components/IntermissionHeader';
import IntermissionProposal from '../components/IntermissionProposal';
import GameVictoryOverlay from '../components/GameVictoryOverlay';
import { ADVENTURE_LEVELS, getLevelData, calculateLevelStars } from './blockfantasy/levelsData';
import { useConfirm } from '../components/ConfirmContext';
import FloatingPiece from './blockfantasy/FloatingPiece';
import BlockGrid from './blockfantasy/BlockGrid';
import BlockShelf from './blockfantasy/BlockShelf';
import PowerupsBar from './blockfantasy/PowerupsBar';

// ── CONSTANTES DES FORMES DE BLOCS ──────────────────────────────────────────
const SHAPE_TEMPLATES = [
  { id: '1x1', matrix: [[1]], color: '#FF3366' },
  { id: '1x2_h', matrix: [[1, 1]], color: '#FF9933' },
  { id: '1x2_v', matrix: [[1], [1]], color: '#FF9933' },
  { id: '1x3_h', matrix: [[1, 1, 1]], color: '#FFFF33' },
  { id: '1x3_v', matrix: [[1], [1], [1]], color: '#FFFF33' },
  { id: '1x4_h', matrix: [[1, 1, 1, 1]], color: '#33FF66' },
  { id: '1x4_v', matrix: [[1], [1], [1], [1]], color: '#33FF66' },
  { id: '1x5_h', matrix: [[1, 1, 1, 1, 1]], color: '#33FFCC' },
  { id: '1x5_v', matrix: [[1], [1], [1], [1], [1]], color: '#33FFCC' },

  // Carrés
  { id: '2x2', matrix: [[1, 1], [1, 1]], color: '#3399FF' },
  { id: '3x3', matrix: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], color: '#CC33FF' },

  // Rectangles
  { id: 'rect_2x3_h', matrix: [[1, 1, 1], [1, 1, 1]], color: '#FF7F50' },
  { id: 'rect_3x2_v', matrix: [[1, 1], [1, 1], [1, 1]], color: '#FF7F50' },
  { id: 'rect_2x4_h', matrix: [[1, 1, 1, 1], [1, 1, 1, 1]], color: '#FF4500' },
  { id: 'rect_4x2_v', matrix: [[1, 1], [1, 1], [1, 1], [1, 1]], color: '#FF4500' },

  // Diagonales
  { id: 'diag_2_1', matrix: [[1, 0], [0, 1]], color: '#00FFFF' },
  { id: 'diag_2_2', matrix: [[0, 1], [1, 0]], color: '#00FFFF' },

  // Formes en L (2x2 et 3x3)
  { id: 'l_2x2_1', matrix: [[1, 0], [1, 1]], color: '#FF33CC' },
  { id: 'l_2x2_2', matrix: [[1, 1], [1, 0]], color: '#FF33CC' },
  { id: 'l_2x2_3', matrix: [[0, 1], [1, 1]], color: '#FF33CC' },
  { id: 'l_2x2_4', matrix: [[1, 1], [0, 1]], color: '#FF33CC' },
  
  { id: 'l_3x3_1', matrix: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], color: '#FF5050' },
  { id: 'l_3x3_2', matrix: [[1, 1, 1], [1, 0, 0], [1, 0, 0]], color: '#FF5050' },
  { id: 'l_3x3_3', matrix: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], color: '#FF5050' },
  { id: 'l_3x3_4', matrix: [[1, 1, 1], [0, 0, 1], [0, 0, 1]], color: '#FF5050' },

  // Formes en T
  { id: 't_3x3_1', matrix: [[1, 1, 1], [0, 1, 0]], color: '#50C878' },
  { id: 't_3x3_2', matrix: [[0, 1, 0], [1, 1, 1]], color: '#50C878' },
  { id: 't_3x3_3', matrix: [[1, 0], [1, 1], [1, 0]], color: '#50C878' },
  { id: 't_3x3_4', matrix: [[0, 1], [1, 1], [0, 1]], color: '#50C878' },

  // Formes en Z / S
  { id: 'z_3x2', matrix: [[1, 1, 0], [0, 1, 1]], color: '#FFCC00' },
  { id: 's_3x2', matrix: [[0, 1, 1], [1, 1, 0]], color: '#FFCC00' }
];

// Outil de rotation de matrice 90° horaire
const rotateMatrix = (matrix) => {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const rotated = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rotated[c][rows - 1 - r] = matrix[r][c];
    }
  }
  return rotated;
};

const getIntermissionTargetScore = (diff, configTarget) => {
  if (configTarget) return Number(configTarget);
  switch (diff) {
    case 'difficile': return 2000;
    case 'moyen': return 1000;
    case 'facile':
    default: return 500;
  }
};

export default function BlockFantasy({
  onBack,
  onScoreSave,
  onLaunchIntermission,
  isIntermission,
  intermissionDifficulty,
  onIntermissionComplete,
  onIntermissionRequest,
  replaySameIntermission,
  onToggleReplaySameIntermission,
  upcomingIntermission,
  onSelectUpcomingIntermission,
  onShuffleUpcomingIntermission,
  intermissionConfig,
  intermissionGames
}) {
  const confirm = useConfirm();
  const [showIntro, setShowIntro] = useState(true);
  const [showCustomization, setShowCustomization] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);

  const [customizations, setCustomizations] = useState(() => {
    return getGameConfig('blockfantasy', 'customizations', {
      theme: 'fantasy', mode: 'classic', gridSize: 10, level: 1
    });
  });

  const activeTheme = isIntermission ? 'fantasy' : (customizations.theme || 'fantasy');
  const activeMode = isIntermission ? 'classic' : (customizations.mode || 'classic');
  const gridSize = isIntermission ? 8 : (customizations.gridSize || 10);
  const currentLevelIndex = customizations.level || 1;

  // Progression Aventure (Étoiles sauvegardées)
  const [starsMap, setStarsMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('retrovision_blockfantasy_stars') || '{}');
    } catch (e) {
      return {};
    }
  });

  // États du plateau
  const [board, setBoard] = useState([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return parseInt(localStorage.getItem('retrovision_blockfantasy_highscore') || '0', 10);
  });
  const [shelfBlocks, setShelfBlocks] = useState([null, null, null]);

  // Drag & Drop Haute Précision & Fluidité Maximale
  const [activeDrag, setActiveDrag] = useState(null);
  const activeDragRef = useRef(null);
  const cachedGridRectRef = useRef(null);
  const lastCellRef = useRef({ row: -999, col: -999, valid: false });
  const [ghostCells, setGhostCells] = useState([]);
  const [anticipateClearCells, setAnticipateClearCells] = useState([]);
  const [anticipateRows, setAnticipateRows] = useState([]);
  const [anticipateCols, setAnticipateCols] = useState([]);
  const [isValidDragHover, setIsValidDragHover] = useState(false);
  const boardRef = useRef(board);
  boardRef.current = board;

  // Combos, Fever & Dynamic Feel
  const [streak, setStreak] = useState(0);
  const [feverMeter, setFeverMeter] = useState(0); // 0 à 100
  const [isFeverActive, setIsFeverActive] = useState(false);
  const [feverTimer, setFeverTimer] = useState(0);
  const [shakeBoard, setShakeBoard] = useState(false);

  // Fin de partie & Aventure
  const [gameOver, setGameOver] = useState(false);
  const [levelVictory, setLevelVictory] = useState(false);
  const [victoryStars, setVictoryStars] = useState(1);
  const [questGoal, setQuestGoal] = useState({ type: 'score', target: 1000, current: 0 });

  // Pouvoirs de Sauvetage Anti-Blocage
  const [rerollUsages, setRerollUsages] = useState(3);
  const [rotationUsages, setRotationUsages] = useState(3);
  const [hammerUsages, setHammerUsages] = useState(2);
  const [jokerUsages, setJokerUsages] = useState(2);
  const [isRotationMode, setIsRotationMode] = useState(false);
  const [isHammerMode, setIsHammerMode] = useState(false);
  const [lastMove, setLastMove] = useState(null);

  // Particules & Animation
  const [particles, setParticles] = useState([]);
  const [floatingScores, setFloatingScores] = useState([]);

  const gridRef = useRef(null);

  const addFloatingScore = (text, x, y, color = '#39FF14') => {
    const id = Date.now() + Math.random();
    setFloatingScores(prev => [...prev, { id, text, x, y, color }]);
    setTimeout(() => {
      setFloatingScores(prev => prev.filter(fs => fs.id !== id));
    }, 1100);
  };

  const spawnParticle = (x, y, color) => {
    for (let i = 0; i < 6; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      setParticles(prev => [...prev, {
        id: Date.now() + Math.random(),
        x, y, vx, vy, color, alpha: 1, size: Math.random() * 6 + 4
      }]);
    }
  };

  // Particules animées fluides (boucle rAF sans remontage d'effet)
  useEffect(() => {
    if (particles.length === 0) return;
    let frameId;
    const updateParticles = () => {
      setParticles(prev => {
        if (prev.length === 0) return prev;
        const next = prev.map(p => ({
          ...p, x: p.x + p.vx, y: p.y + p.vy, vy: p.vy + 0.15, alpha: p.alpha - 0.03
        })).filter(p => p.alpha > 0);
        if (next.length > 0) {
          frameId = requestAnimationFrame(updateParticles);
        }
        return next;
      });
    };
    frameId = requestAnimationFrame(updateParticles);
    return () => cancelAnimationFrame(frameId);
  }, [particles.length > 0]);

  // Décompte du Mode Fever
  useEffect(() => {
    if (!isFeverActive) return;
    const interval = setInterval(() => {
      setFeverTimer(prev => {
        if (prev <= 1) {
          setIsFeverActive(false);
          setFeverMeter(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isFeverActive]);

  // Initialisation à chaque changement de mode ou niveau
  useEffect(() => {
    initGame();
  }, [gridSize, activeMode, currentLevelIndex, intermissionDifficulty]);

  // Hook de test pour vérifier l'écran de Game Over en conditions réelles
  useEffect(() => {
    window.__setBlockFantasyGameOver = (val) => setGameOver(Boolean(val));
    return () => {
      delete window.__setBlockFantasyGameOver;
    };
  }, []);

  // Écouteurs globaux de Drag & Drop PointerEvents (0ms latence, fluide 120Hz/144Hz)
  useEffect(() => {
    if (!activeDrag) {
      document.documentElement.style.removeProperty('--drag-x');
      document.documentElement.style.removeProperty('--drag-y');
      setGhostCells([]);
      setAnticipateClearCells([]);
      setAnticipateRows([]);
      setAnticipateCols([]);
      setIsValidDragHover(false);
      return;
    }

    const handlePointerMove = (e) => {
      const drag = activeDragRef.current;
      const gridRect = cachedGridRectRef.current;
      if (!drag || !gridRect) return;

      const clientX = e.clientX;
      const clientY = e.clientY;

      const px = clientX - drag.dragOffsetX;
      const py = clientY - drag.dragOffsetY;

      // Mise à jour matérielle GPU instantanée (0ms de latence, zéro re-render React)
      document.documentElement.style.setProperty('--drag-x', `${px}px`);
      document.documentElement.style.setProperty('--drag-y', `${py}px`);

      // Coordonnées de grille sans Layout Thrashing (rect en cache)
      const relX = px - gridRect.left;
      const relY = py - gridRect.top;
      const cellWidth = gridRect.width / gridSize;

      const startCol = Math.round(relX / cellWidth);
      const startRow = Math.round(relY / cellWidth);

      if (startRow === lastCellRef.current.row && startCol === lastCellRef.current.col) {
        return;
      }

      const currentBoard = boardRef.current;
      const canPlace = canPlaceBlock(currentBoard, drag.matrix, startRow, startCol, gridSize);

      if (canPlace) {
        lastCellRef.current = { row: startRow, col: startCol, valid: true };
        const blockRows = drag.matrix.length;
        const blockCols = drag.matrix[0].length;
        const cells = [];
        for (let r = 0; r < blockRows; r++) {
          for (let c = 0; c < blockCols; c++) {
            if (drag.matrix[r][c] === 1) {
              const bR = startRow + r;
              const bC = startCol + c;
              if (bR >= 0 && bR < gridSize && bC >= 0 && bC < gridSize) {
                cells.push(bR * gridSize + bC);
              }
            }
          }
        }
        setGhostCells(cells);
        setIsValidDragHover(true);

        const tempBoard = [...currentBoard];
        cells.forEach(idx => { tempBoard[idx] = { color: drag.color }; });

        const fullRows = [];
        const fullCols = [];
        for (let r = 0; r < gridSize; r++) {
          let isFull = true;
          for (let c = 0; c < gridSize; c++) {
            if (tempBoard[r * gridSize + c] === null) { isFull = false; break; }
          }
          if (isFull) fullRows.push(r);
        }
        for (let c = 0; c < gridSize; c++) {
          let isFull = true;
          for (let r = 0; r < gridSize; r++) {
            if (tempBoard[r * gridSize + c] === null) { isFull = false; break; }
          }
          if (isFull) fullCols.push(c);
        }

        setAnticipateRows(fullRows);
        setAnticipateCols(fullCols);

        const toClear = new Set();
        fullRows.forEach(r => { for (let c = 0; c < gridSize; c++) toClear.add(r * gridSize + c); });
        fullCols.forEach(c => { for (let r = 0; r < gridSize; r++) toClear.add(r * gridSize + c); });
        setAnticipateClearCells(Array.from(toClear));
      } else {
        if (lastCellRef.current.valid || lastCellRef.current.row !== -999) {
          lastCellRef.current = { row: startRow, col: startCol, valid: false };
          setGhostCells([]);
          setAnticipateClearCells([]);
          setAnticipateRows([]);
          setAnticipateCols([]);
          setIsValidDragHover(false);
        }
      }
    };

    const handlePointerUp = (e) => {
      const drag = activeDragRef.current;
      const gridRect = cachedGridRectRef.current;

      document.documentElement.style.removeProperty('--drag-x');
      document.documentElement.style.removeProperty('--drag-y');

      if (!drag || !gridRect) {
        activeDragRef.current = null;
        setActiveDrag(null);
        return;
      }

      const clientX = e.clientX;
      const clientY = e.clientY;
      const px = clientX - drag.dragOffsetX;
      const py = clientY - drag.dragOffsetY;
      const relX = px - gridRect.left;
      const relY = py - gridRect.top;
      const cellWidth = gridRect.width / gridSize;

      const startCol = Math.round(relX / cellWidth);
      const startRow = Math.round(relY / cellWidth);

      const currentBoard = boardRef.current;
      if (canPlaceBlock(currentBoard, drag.matrix, startRow, startCol, gridSize)) {
        placeBlock(startRow, startCol, drag.matrix, drag.color, drag.blockIndex);
      } else {
        sound.playShake?.();
      }

      activeDragRef.current = null;
      lastCellRef.current = { row: -999, col: -999, valid: false };
      setActiveDrag(null);
      setGhostCells([]);
      setAnticipateClearCells([]);
      setAnticipateRows([]);
      setAnticipateCols([]);
      setIsValidDragHover(false);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      document.documentElement.style.removeProperty('--drag-x');
      document.documentElement.style.removeProperty('--drag-y');
    };
  }, [Boolean(activeDrag), gridSize]);

  const initGame = () => {
    const totalCells = gridSize * gridSize;
    const initialBoard = Array(totalCells).fill(null);

    if (activeMode === 'arcade') {
      const activeLvl = getLevelData(currentLevelIndex);
      if (activeLvl && activeLvl.prePlaced) {
        activeLvl.prePlaced.forEach(cell => {
          const idx = cell.r * gridSize + cell.c;
          if (idx >= 0 && idx < totalCells) {
            initialBoard[idx] = {
              color: cell.color || '#64748b',
              isStone: Boolean(cell.isStone),
              isIce: Boolean(cell.isIce),
              isGold: Boolean(cell.isGold),
              hits: cell.hits || (cell.isIce ? 1 : 0)
            };
          }
        });
      }
      setQuestGoal({ type: activeLvl.goal.type, target: activeLvl.goal.target, current: 0 });
    } else if (isIntermission) {
      const targetScore = getIntermissionTargetScore(intermissionDifficulty, intermissionConfig?.blockfantasy?.target);
      setQuestGoal({ type: 'score', target: targetScore, current: 0 });
    }

    setBoard(initialBoard);
    setScore(0);
    setStreak(0);
    setFeverMeter(0);
    setIsFeverActive(false);
    setFeverTimer(0);
    setGameOver(false);
    setLevelVictory(false);
    setRerollUsages(3);
    setRotationUsages(3);
    setHammerUsages(2);
    setJokerUsages(2);
    setIsRotationMode(false);
    setIsHammerMode(false);
    setLastMove(null);
    setGhostCells([]);
    setAnticipateClearCells([]);
    setAnticipateRows([]);
    setAnticipateCols([]);
    setShelfBlocks([getRandomBlock(), getRandomBlock(), getRandomBlock()]);
  };

  useEffect(() => {
    window.__setBlockFantasyGameOver = setGameOver;
    return () => {
      delete window.__setBlockFantasyGameOver;
    };
  }, []);

  const getRandomBlock = () => {
    const randIdx = Math.floor(Math.random() * SHAPE_TEMPLATES.length);
    return SHAPE_TEMPLATES[randIdx];
  };

  // --- ACTIONS DE SAUVETAGE ANTI-BLOCAGE ---

  const handleReroll = () => {
    if (rerollUsages <= 0 || levelVictory) return;
    sound.playClick?.();
    const nextShelf = shelfBlocks.map(block => block === null ? null : getRandomBlock());
    setShelfBlocks(nextShelf);
    setRerollUsages(prev => prev - 1);
    if (gridRef.current) {
      const rect = gridRef.current.getBoundingClientRect();
      addFloatingScore('🎲 RELANCE !', rect.width / 2, rect.height / 2, '#38BDF8');
    }
    if (gameOver) {
      checkGameOverState(board, nextShelf);
    }
  };

  const toggleRotationMode = () => {
    if (rotationUsages <= 0 || levelVictory) return;
    sound.playClick?.();
    setIsHammerMode(false);
    setIsRotationMode(!isRotationMode);
  };

  const toggleHammerMode = () => {
    if (hammerUsages <= 0 || levelVictory) return;
    sound.playClick?.();
    setIsRotationMode(false);
    if (gameOver) setGameOver(false);
    setIsHammerMode(!isHammerMode);
  };

  const handleUseJoker = () => {
    if (jokerUsages <= 0 || levelVictory) return;
    sound.playPowerup?.();
    const emptySlotIdx = shelfBlocks.findIndex(b => b === null);
    const targetIdx = emptySlotIdx !== -1 ? emptySlotIdx : 0;
    const newShelf = [...shelfBlocks];
    newShelf[targetIdx] = { id: 'joker_1x1', matrix: [[1]], color: '#FACC15', isJoker: true };
    setShelfBlocks(newShelf);
    setJokerUsages(prev => prev - 1);
    if (gridRef.current) {
      const rect = gridRef.current.getBoundingClientRect();
      addFloatingScore('🪄 BLOC JOKER 1x1 !', rect.width / 2, rect.height / 2, '#FACC15');
    }
    if (gameOver) {
      checkGameOverState(board, newShelf);
    }
  };

  const handleHammerCellClick = (index) => {
    if (!isHammerMode || !board[index]) return;
    sound.playBlockHammer?.();
    const nextBoard = [...board];
    const victim = nextBoard[index];
    nextBoard[index] = null;
    setBoard(nextBoard);
    setHammerUsages(prev => prev - 1);
    setIsHammerMode(false);

    // Particules de destruction
    if (gridRef.current) {
      const rect = gridRef.current.getBoundingClientRect();
      const r = Math.floor(index / gridSize);
      const c = index % gridSize;
      const cellW = rect.width / gridSize;
      spawnParticle(c * cellW + cellW / 2, r * cellW + cellW / 2, victim.color || '#F43F5E');
      addFloatingScore('🔨 BRISÉ !', c * cellW + cellW / 2, r * cellW + cellW / 2, '#F43F5E');
    }

    // Mise à jour de quête si c'était une pierre ou de la glace
    if (activeMode === 'arcade') {
      if (victim.isStone && questGoal.type === 'clear_stone') {
        setQuestGoal(prev => {
          const nextCur = Math.min(prev.target, prev.current + 1);
          if (nextCur >= prev.target) handleLevelSuccess();
          return { ...prev, current: nextCur };
        });
      } else if (victim.isIce && questGoal.type === 'clear_ice') {
        setQuestGoal(prev => {
          const nextCur = Math.min(prev.target, prev.current + 1);
          if (nextCur >= prev.target) handleLevelSuccess();
          return { ...prev, current: nextCur };
        });
      }
    }

    checkGameOverState(nextBoard, shelfBlocks);
  };

  const handleUndo = () => {
    if (!lastMove || levelVictory) return;
    sound.playClick?.();
    setBoard(lastMove.board);
    setScore(lastMove.score);
    setStreak(lastMove.streak);
    setShelfBlocks(lastMove.shelfBlocks);
    setQuestGoal(lastMove.questGoal);
    setLastMove(null);
    setGameOver(false);
  };

  // --- DRAG & DROP POINTER EVENTS HAUTE PRÉCISION (GPU ACCELERATED VIA CSS VARIABLES) ---

  const handleBlockPointerDown = (e, block, index) => {
    if ((gameOver && !isRotationMode) || levelVictory || isHammerMode) return;

    if (isRotationMode) {
      const rotatedMatrix = rotateMatrix(block.matrix);
      const newShelf = [...shelfBlocks];
      newShelf[index] = { ...block, matrix: rotatedMatrix };
      setShelfBlocks(newShelf);
      setRotationUsages(prev => prev - 1);
      setIsRotationMode(false);
      sound.playClick?.();
      checkGameOverState(board, newShelf);
      return;
    }

    e.preventDefault();

    if (!gridRef.current) return;
    const gridRect = gridRef.current.getBoundingClientRect();
    cachedGridRectRef.current = gridRect;

    const cellWidth = gridRect.width / gridSize;
    const blockRows = block.matrix.length;
    const blockCols = block.matrix[0].length;

    const isTouch = e.pointerType === 'touch';
    const clientX = e.clientX;
    const clientY = e.clientY;

    const dragOffsetX = (blockCols * cellWidth) / 2;
    const dragOffsetY = isTouch ? (blockRows * cellWidth) + 36 : (blockRows * cellWidth) / 2;

    const px = clientX - dragOffsetX;
    const py = clientY - dragOffsetY;

    document.documentElement.style.setProperty('--drag-x', `${px}px`);
    document.documentElement.style.setProperty('--drag-y', `${py}px`);

    const dragData = {
      blockIndex: index,
      shape: block,
      matrix: block.matrix,
      color: block.color,
      cellWidth,
      dragOffsetX,
      dragOffsetY,
      isTouch
    };

    activeDragRef.current = dragData;
    lastCellRef.current = { row: -999, col: -999, valid: false };
    setActiveDrag(dragData);
  };

  const canPlaceBlock = (boardArray, matrix, startRow, startCol, size) => {
    if (!matrix || !boardArray) return false;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] === 1) {
          const bR = startRow + r;
          const bC = startCol + c;
          // Sécurité stricte anti-wrapping :
          // Si une seule tuile dépasse à gauche, à droite, en haut ou en bas, le bloc est 100% invalide !
          if (bR < 0 || bR >= size || bC < 0 || bC >= size) return false;
          if (boardArray[bR * size + bC] !== null) return false;
        }
      }
    }
    return true;
  };

  const placeBlock = (startRow, startCol, matrix, color, blockIndex) => {
    // Sauvegarde Undo
    setLastMove({
      board: [...board],
      score,
      streak,
      feverMeter,
      isFeverActive,
      shelfBlocks: [...shelfBlocks],
      questGoal: { ...questGoal }
    });

    const nextBoard = [...board];
    let cellsPlaced = 0;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] === 1) {
          const bR = startRow + r;
          const bC = startCol + c;
          if (bR >= 0 && bR < gridSize && bC >= 0 && bC < gridSize) {
            nextBoard[bR * gridSize + bC] = { color, isStone: false, isIce: false };
            cellsPlaced++;
          }
        }
      }
    }

    const nextShelf = [...shelfBlocks];
    nextShelf[blockIndex] = null;

    // Son de pose de tuile net
    sound.playBlockPlace?.(cellsPlaced);

    // Multiplicateur Fever
    const multiplier = isFeverActive ? 2 : 1;
    let scoreGained = cellsPlaced * multiplier;

    // Détection des lignes et colonnes pleines
    const linesToClear = [];
    const colsToClear = [];
    for (let r = 0; r < gridSize; r++) {
      let isFull = true;
      for (let c = 0; c < gridSize; c++) {
        if (nextBoard[r * gridSize + c] === null) { isFull = false; break; }
      }
      if (isFull) linesToClear.push(r);
    }
    for (let c = 0; c < gridSize; c++) {
      let isFull = true;
      for (let r = 0; r < gridSize; r++) {
        if (nextBoard[r * gridSize + c] === null) { isFull = false; break; }
      }
      if (isFull) colsToClear.push(c);
    }

    const clearedIndices = new Set();
    linesToClear.forEach(r => { for (let c = 0; c < gridSize; c++) clearedIndices.add(r * gridSize + c); });
    colsToClear.forEach(c => { for (let r = 0; r < gridSize; r++) clearedIndices.add(r * gridSize + c); });

    const totalLinesCleared = linesToClear.length + colsToClear.length;
    const isCrossBlast = linesToClear.length > 0 && colsToClear.length > 0;

    if (totalLinesCleared > 0) {
      // Calcul du streak et points
      const nextStreak = streak + 1;
      setStreak(nextStreak);

      let clearPoints = totalLinesCleared === 1 ? 120 : totalLinesCleared === 2 ? 350 : totalLinesCleared === 3 ? 750 : totalLinesCleared === 4 ? 1300 : 2000;
      if (isCrossBlast) clearPoints += 600; // Bonus Cross Blast

      const streakBonus = nextStreak > 1 ? (nextStreak - 1) * 80 : 0;
      scoreGained += (clearPoints + streakBonus) * multiplier;

      // Sons addictifs & Screen Shake
      if (isCrossBlast) {
        sound.playBlockCrossBlast?.();
        triggerScreenShake();
      } else if (nextStreak > 1) {
        sound.playBlockCombo?.(nextStreak);
        if (totalLinesCleared >= 2) triggerScreenShake();
      } else {
        if (totalLinesCleared === 1) sound.playExplosion?.(); else sound.playScore?.();
      }

      // Progression Fever Gauge
      const feverGain = totalLinesCleared * 24 + (isCrossBlast ? 40 : 0);
      setFeverMeter(prev => {
        const nextM = Math.min(100, prev + feverGain);
        if (nextM >= 100 && !isFeverActive) {
          setIsFeverActive(true);
          setFeverTimer(12);
          sound.playFeverActive?.();
          if (gridRef.current) {
            const rect = gridRef.current.getBoundingClientRect();
            addFloatingScore('🔥 FANTASY FEVER x2! 🔥', rect.width / 2, 40, '#F59E0B');
          }
        }
        return nextM;
      });

      // Nom du Combo
      let comboName = '';
      if (isCrossBlast) {
        comboName = '⚡ CROSS BLAST!';
      } else if (nextStreak >= 5) {
        comboName = `👑 GODLIKE x${nextStreak}!`;
      } else if (nextStreak >= 3) {
        comboName = `🔥 SUPER COMBO x${nextStreak}!`;
      } else if (nextStreak === 2) {
        comboName = '✨ COMBO x2!';
      } else if (totalLinesCleared === 2) {
        comboName = 'DOUBLE LIGNE!';
      } else if (totalLinesCleared >= 3) {
        comboName = 'MEGA BLAST!';
      }

      // Position du floating score
      let centerX = 150, centerY = 150;
      if (clearedIndices.size > 0 && gridRef.current) {
        const rect = gridRef.current.getBoundingClientRect();
        const indices = Array.from(clearedIndices);
        const rSum = indices.reduce((acc, idx) => acc + Math.floor(idx / gridSize), 0);
        const cSum = indices.reduce((acc, idx) => acc + (idx % gridSize), 0);
        centerX = (cSum / indices.length) * (rect.width / gridSize) + (rect.width / gridSize / 2);
        centerY = (rSum / indices.length) * (rect.width / gridSize) + (rect.width / gridSize / 2);
      }
      addFloatingScore(`+${(clearPoints + streakBonus) * multiplier} ${comboName}`, centerX, centerY, isCrossBlast ? '#FACC15' : '#39FF14');

      // Traitement des cellules spéciales (pierres, glaces, or)
      let stonesBroken = 0;
      let iceBroken = 0;

      clearedIndices.forEach(idx => {
        const targetCell = nextBoard[idx];
        if (gridRef.current) {
          const rect = gridRef.current.getBoundingClientRect();
          const r = Math.floor(idx / gridSize);
          const c = idx % gridSize;
          const cellW = rect.width / gridSize;
          spawnParticle(c * cellW + cellW / 2, r * cellW + cellW / 2, targetCell?.color || '#fff');
        }

        if (targetCell?.isStone) stonesBroken++;
        if (targetCell?.isIce) iceBroken++;
        if (targetCell?.isGold) scoreGained += 500 * multiplier;

        nextBoard[idx] = null;
      });

      // Gestion des objectifs Aventure
      if (activeMode === 'arcade') {
        updateQuestProgress(totalLinesCleared, isCrossBlast, nextStreak, stonesBroken, iceBroken);
      }
    } else {
      setStreak(0);
      setFeverMeter(prev => Math.max(0, prev - 6));
    }

    setBoard(nextBoard);
    const newTotalScore = score + scoreGained;
    setScore(newTotalScore);

    if (isIntermission) {
      setQuestGoal(prev => {
        const nextCur = Math.min(prev.target, newTotalScore);
        if (nextCur >= prev.target && prev.current < prev.target) {
          if (gridRef.current) {
            const rect = gridRef.current.getBoundingClientRect();
            addFloatingScore('🎉 SCORE ATTEINT !', rect.width / 2, rect.height / 2, '#39FF14');
          }
          setLevelVictory(true);
        }
        return { ...prev, current: nextCur };
      });
    }

    if (activeMode === 'classic' && newTotalScore > highScore) {
      setHighScore(newTotalScore);
      localStorage.setItem('retrovision_blockfantasy_highscore', newTotalScore.toString());
      if (onScoreSave) onScoreSave('Block Fantasy', newTotalScore);
    }

    // Régénération du présentoir si vidé
    let finalShelf = nextShelf;
    if (nextShelf.every(b => b === null)) {
      finalShelf = [getRandomBlock(), getRandomBlock(), getRandomBlock()];
      setShelfBlocks(finalShelf);
    } else {
      setShelfBlocks(finalShelf);
    }

    checkGameOverState(nextBoard, finalShelf);
  };

  const triggerScreenShake = () => {
    setShakeBoard(true);
    setTimeout(() => setShakeBoard(false), 320);
  };

  const updateQuestProgress = (lines, isCross, currentStreak, stones, ice) => {
    setQuestGoal(prev => {
      let delta = 0;
      if (prev.type === 'lines') delta = lines;
      else if (prev.type === 'double_clears' && lines >= 2) delta = 1;
      else if (prev.type === 'cross_blast' && isCross) delta = 1;
      else if (prev.type === 'combo_streak') {
        return { ...prev, current: Math.max(prev.current, currentStreak) };
      }
      else if (prev.type === 'clear_stone') delta = stones;
      else if (prev.type === 'clear_ice') delta = ice;
      else if (prev.type === 'clear_stone_and_ice') delta = stones + ice;
      else if (prev.type === 'fever_count' && isFeverActive) delta = 1;

      const nextCur = Math.min(prev.target, prev.current + delta);
      if (nextCur >= prev.target) {
        handleLevelSuccess();
      }
      return { ...prev, current: nextCur };
    });
  };

  const handleLevelSuccess = () => {
    setLevelVictory(true);
    sound.playChapterVictory?.();
    const starsEarned = calculateLevelStars(currentLevelIndex, score);
    setVictoryStars(starsEarned);

    // Sauvegarde de progression
    const nextStars = { ...starsMap, [currentLevelIndex]: Math.max(starsMap[currentLevelIndex] || 0, starsEarned) };
    setStarsMap(nextStars);
    try {
      localStorage.setItem('retrovision_blockfantasy_stars', JSON.stringify(nextStars));
    } catch (e) {}

    // Débloquer niveau suivant
    if (currentLevelIndex < ADVENTURE_LEVELS.length) {
      setCustomizations(prev => {
        const next = { ...prev, level: currentLevelIndex + 1 };
        updateGameConfig('blockfantasy', 'customizations', next);
        return next;
      });
    }
  };

  const checkGameOverState = (boardArray, shelf) => {
    let canPlay = false;
    for (let i = 0; i < shelf.length; i++) {
      if (shelf[i]) {
        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            if (canPlaceBlock(boardArray, shelf[i].matrix, r, c, gridSize)) {
              canPlay = true;
              break;
            }
          }
          if (canPlay) break;
        }
      }
      if (canPlay) break;
    }

    if (!canPlay) {
      setGameOver(true);
      sound.playBlockedAlert?.();
    } else {
      setGameOver(false);
    }
  };

  const handleBackWithConfirm = async () => {
    if (!gameOver && !levelVictory && score > 0) {
      const ok = await confirm({
        title: "Quitter Block Fantasy ?",
        message: "Voulez-vous vraiment quitter la partie en cours ?",
        confirmText: "Oui, quitter",
        cancelText: "Continuer à jouer",
        confirmVariant: "danger"
      });
      if (ok) onBack();
    } else {
      onBack();
    }
  };

  const getContainerStyles = () => {
    switch (activeTheme) {
      case 'wood': return { background: '#4e3629', border: '4px solid #3d2417', boxShadow: 'inset 0 0 30px rgba(0,0,0,0.8), 0 10px 20px rgba(0,0,0,0.5)', borderRadius: '12px' };
      case 'jewel': return { background: 'linear-gradient(135deg, #1e1b4b 0%, #0f0b29 100%)', border: '2px solid rgba(255,255,255,0.1)', boxShadow: '0 20px 40px rgba(0,0,0,0.6)', borderRadius: '24px' };
      default: return { background: 'radial-gradient(circle at center, #0f081d 0%, #030107 100%)', border: '2px solid #39FF14', boxShadow: '0 0 20px rgba(57, 255, 20, 0.25), inset 0 0 12px rgba(57, 255, 20, 0.1)', borderRadius: '16px' };
    }
  };

  const getBoardStyles = () => {
    switch (activeTheme) {
      case 'wood': return { border: '8px solid #3d2417', borderRadius: '12px', boxShadow: '0 6px 12px rgba(0,0,0,0.6)' };
      case 'jewel': return { border: '2.5px solid rgba(255,255,255,0.18)', borderRadius: '14px', boxShadow: '0 8px 24px rgba(255,255,255,0.05)' };
      default: return { border: isFeverActive ? '3px solid #F59E0B' : '3px solid #39FF14', borderRadius: '10px', boxShadow: isFeverActive ? '0 0 24px rgba(245, 158, 11, 0.6)' : '0 0 16px rgba(57, 255, 20, 0.3)' };
    }
  };

  const getShelfStyles = () => {
    switch (activeTheme) {
      case 'wood': return { border: '4px solid #3d2417', background: 'rgba(0,0,0,0.3)', boxShadow: 'inset 0 4px 8px rgba(0,0,0,0.5)' };
      case 'jewel': return { border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.05)', backdropFilter: 'blur(4px)' };
      default: return { border: '2px dashed rgba(57, 255, 20, 0.4)', background: 'rgba(57, 255, 20, 0.05)', boxShadow: 'inset 0 0 10px rgba(57,255,20,0.1)' };
    }
  };

  // Boutique / Personnalisation
  if (showCustomization) {
    const categories = [
      {
        id: 'theme',
        name: 'Thème Visuel',
        icon: '🎨',
        items: [
          { id: 'fantasy', name: 'Néon Fantasy', icon: '✨' },
          { id: 'wood', name: 'Bois Cosy', icon: '🪵' },
          { id: 'jewel', name: 'Gemmes Translucides', icon: '💎' }
        ]
      },
      {
        id: 'mode',
        name: 'Mode de Jeu',
        icon: '🎮',
        items: [
          { id: 'classic', name: 'Classique Sans Fin', icon: '♾️' },
          { id: 'arcade', name: 'Aventure (10 Chapitres)', icon: '🗺️' }
        ]
      }
    ];

    if (activeMode === 'classic') {
      categories.push({
        id: 'gridSize',
        name: 'Taille de Grille',
        icon: '📐',
        items: [
          { id: 12, name: 'Géant (12x12)', icon: '📏' },
          { id: 10, name: 'Standard (10x10)', icon: '📐' },
          { id: 8, name: 'Mini (8x8)', icon: '🧩' }
        ]
      });
    }

    return (
      <Boutique
        title="BOUTIQUE BLOCK"
        icon="🧱"
        categories={categories}
        currentSelections={{
          theme: activeTheme,
          mode: activeMode,
          gridSize: gridSize,
          level: currentLevelIndex
        }}
        onSelect={(cat, val) => {
          setCustomizations(prev => {
            const next = { ...prev, [cat]: val };
            updateGameConfig('blockfantasy', 'customizations', next);
            return next;
          });
        }}
        onClose={() => setShowCustomization(false)}
      />
    );
  }

  const activeLvlInfo = activeMode === 'arcade' ? getLevelData(currentLevelIndex) : null;

  return (
    <>
      {showIntro && !isIntermission && (
        <GameIntro
          gameName="BLOCK FANTASY"
          icon="🧱"
          colors={['#39FF14', '#FF3366', '#3399FF']}
          particleType="blocks"
          onComplete={() => setShowIntro(false)}
        />
      )}

      <div className="blockfantasy-container game-container" style={{ ...containerStyle, ...getContainerStyles() }}>
        {/* HEADER COMPACT ET ÉPURÉ (MOINS DE 110PX AU LIEU DE 275PX) */}
        {!isIntermission && (
          <div style={compactHeaderStyle}>
            {/* Ligne 1 : Navigation & Stats unifiées */}
            <GameHeader
              title="BLOCK FANTASY"
              onBack={handleBackWithConfirm}
              gameId="blockfantasy"
              onLaunchIntermission={onLaunchIntermission || onIntermissionRequest}
              onRestart={initGame}
              restartTitle="Recommencer"
              onShop={() => setShowCustomization(true)}
              showShop={true}
              centerContent={
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {/* Mode Toggle Pills */}
                  <div style={modePillGroupStyle}>
                    <button
                      onClick={() => {
                        if (activeMode !== 'classic') {
                          setCustomizations(prev => {
                            const next = { ...prev, mode: 'classic' };
                            updateGameConfig('blockfantasy', 'customizations', next);
                            return next;
                          });
                        }
                      }}
                      style={{
                        ...modePillStyle,
                        background: activeMode === 'classic' ? 'rgba(57,255,20,0.2)' : 'transparent',
                        color: activeMode === 'classic' ? '#39FF14' : '#94a3b8',
                        border: activeMode === 'classic' ? '1px solid #39FF14' : '1px solid transparent'
                      }}
                    >
                      ♾️ Classique
                    </button>
                    <button
                      onClick={() => {
                        if (activeMode !== 'arcade') {
                          setCustomizations(prev => {
                            const next = { ...prev, mode: 'arcade' };
                            updateGameConfig('blockfantasy', 'customizations', next);
                            return next;
                          });
                        } else {
                          setShowLevelSelect(true);
                        }
                      }}
                      style={{
                        ...modePillStyle,
                        background: activeMode === 'arcade' ? 'rgba(56,189,248,0.2)' : 'transparent',
                        color: activeMode === 'arcade' ? '#38BDF8' : '#94a3b8',
                        border: activeMode === 'arcade' ? '1px solid #38BDF8' : '1px solid transparent'
                      }}
                    >
                      🗺️ Ch.{currentLevelIndex}
                    </button>
                  </div>

                  {/* Score & Record inline */}
                  <div style={inlineStatsStyle}>
                    <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                      PTS <span style={{ color: '#fff', fontWeight: 'bold', fontSize: '13px' }}>{score}</span>
                    </div>
                    <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                      REC <span style={{ color: '#FACC15', fontWeight: 'bold', fontSize: '13px' }}>{highScore}</span>
                    </div>
                  </div>
                </div>
              }
            />

            {/* Ligne 2 : Objectif Aventure & Jauge Fever intégrés */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', width: '100%', marginTop: '4px' }}>
              {activeMode === 'arcade' && activeLvlInfo ? (
                <div
                  onClick={() => setShowLevelSelect(true)}
                  style={compactChapterBadgeStyle}
                  title="Cliquer pour changer de chapitre"
                >
                  <span style={{ fontSize: '13px' }}>{activeLvlInfo.icon}</span>
                  <span style={{ color: '#FACC15', fontWeight: 'bold' }}>Ch.{activeLvlInfo.id} :</span>
                  <span style={{ color: '#39FF14', fontWeight: 'bold' }}>{questGoal.current}/{questGoal.target}</span>
                  <span style={{ fontSize: '9px', color: '#38BDF8' }}>🗺️</span>
                </div>
              ) : (
                <div
                  id="blockfantasy-mode-label"
                  onClick={() => setGameOver(prev => !prev)}
                  style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 'bold', cursor: 'pointer' }}
                  title="Cliquer pour tester l'écran Aucun Emplacement"
                >
                  MODE SANS FIN
                </div>
              )}

              {/* Jauge Fever Fine & Compacte */}
              <div style={compactFeverContainerStyle}>
                <span style={{ fontSize: '9px', color: isFeverActive ? '#F59E0B' : '#94a3b8', fontWeight: 'bold' }}>
                  {isFeverActive ? `🔥 FEVER x2 (${feverTimer}s)` : `⚡ FEVER ${Math.round(feverMeter)}%`}
                </span>
                <div style={compactFeverOuterStyle}>
                  <div
                    style={{
                      ...compactFeverInnerStyle,
                      width: `${isFeverActive ? (feverTimer / 12) * 100 : feverMeter}%`,
                      background: isFeverActive ? 'linear-gradient(90deg, #F59E0B 0%, #EF4444 100%)' : 'linear-gradient(90deg, #3B82F6 0%, #8B5CF6 100%)'
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {isIntermission && (
          <div style={{ width: '100%', marginBottom: '10px' }}>
            <IntermissionHeader
              instructionText={`🎯 Objectif Score Flash : ${score} / ${questGoal?.target || 1000} pts`}
              onRestart={initGame}
              onOtherGame={onIntermissionRequest}
              onSkip={() => onIntermissionComplete && onIntermissionComplete(false)}
              replaySame={replaySameIntermission}
              onToggleReplaySame={onToggleReplaySameIntermission}
              progress={questGoal && questGoal.target > 0 ? Math.min(1, score / questGoal.target) : 0}
            />
            {/* Barre de progression Score Flash & Fever */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '6px 12px',
              background: 'rgba(15, 23, 42, 0.75)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              borderRadius: '10px',
              marginTop: '4px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                <span style={{ fontSize: '13px' }}>🎯</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 'bold', marginBottom: '3px' }}>
                    <span style={{ color: '#94a3b8' }}>SCORE FLASH</span>
                    <span style={{ color: score >= (questGoal?.target || 1000) ? '#39FF14' : '#FACC15' }}>
                      {score} / {questGoal?.target || 1000} pts
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{
                      width: `${Math.min(100, ((score / (questGoal?.target || 1000)) * 100))}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #3B82F6 0%, #10B981 100%)',
                      transition: 'width 0.3s ease'
                    }} />
                  </div>
                </div>
              </div>

              {/* Jauge Fever */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', color: isFeverActive ? '#F59E0B' : '#94a3b8', fontWeight: 'bold' }}>
                  {isFeverActive ? `🔥 x2 (${feverTimer}s)` : `⚡ ${Math.round(feverMeter)}%`}
                </span>
              </div>
            </div>
          </div>
        )}

        {isRotationMode && (
          <div style={{ textAlign: 'center', fontSize: '11px', color: '#39FF14', margin: '2px 0', fontWeight: 'bold' }}>
            Sélectionnez un bloc ci-dessous pour le faire pivoter
          </div>
        )}

        {isHammerMode && (
          <div style={{ textAlign: 'center', fontSize: '11px', color: '#F43F5E', margin: '2px 0', fontWeight: 'bold', animation: 'blink 1s infinite' }}>
            🔨 Cliquez sur une case du plateau pour la pulvériser !
          </div>
        )}

        {/* Plateau de Jeu avec Screen Shake, Anticipation Laser & GameOverOverlay intégré (Zero-Scroll) */}
        <BlockGrid
          gridRef={gridRef}
          board={board}
          gridSize={gridSize}
          theme={activeTheme}
          isFeverActive={isFeverActive}
          ghostCells={ghostCells}
          anticipateClearCells={anticipateClearCells}
          anticipateRows={anticipateRows}
          anticipateCols={anticipateCols}
          isValidDragHover={isValidDragHover}
          activeDragColor={activeDrag?.color}
          isHammerMode={isHammerMode}
          onCellClick={handleHammerCellClick}
          particles={particles}
          floatingScores={floatingScores}
          shakeBoard={shakeBoard}
          gameOver={gameOver}
          gameOverProps={{
            score,
            highScore,
            hammerUsages,
            rerollUsages,
            rotationUsages,
            jokerUsages,
            hasUndo: Boolean(lastMove),
            onUseHammer: () => { setGameOver(false); setIsHammerMode(true); },
            onUseReroll: handleReroll,
            onUseRotation: toggleRotationMode,
            onUseJoker: handleUseJoker,
            onUndo: handleUndo,
            onRestart: initGame
          }}
        />

        {/* Présentoir des Blocs du Joueur */}
        <BlockShelf
          shelfBlocks={shelfBlocks}
          activeTheme={activeTheme}
          isRotationMode={isRotationMode}
          activeDragIndex={activeDrag?.blockIndex}
          onPointerDownBlock={handleBlockPointerDown}
        />

        {/* Barre d'Actions / Pouvoirs (.blazer_options) placée en bas de l'écran pour une ergonomie optimale au pouce */}
        <PowerupsBar
          hammerUsages={hammerUsages}
          rerollUsages={rerollUsages}
          rotationUsages={rotationUsages}
          jokerUsages={jokerUsages}
          lastMove={lastMove}
          isHammerMode={isHammerMode}
          isRotationMode={isRotationMode}
          onHammer={toggleHammerMode}
          onReroll={handleReroll}
          onRotate={toggleRotationMode}
          onJoker={handleUseJoker}
          onUndo={handleUndo}
          disabled={gameOver || levelVictory}
        />

        {/* Pièce Flottante ultra-fluide via CSS variables & React Portal (120Hz, zéro lag, zéro saut) */}
        <FloatingPiece activeDrag={activeDrag} />

        {/* Unified Victory Overlay */}
        <GameVictoryOverlay
          isOpen={levelVictory}
          gameKey="blockfantasy"
          score={score}
          title="CHAPITRE RÉUSSI !"
          badgeIcon="⭐"
          subtitle={`Objectif du chapitre ${currentLevelIndex} accompli avec brio (${'⭐'.repeat(victoryStars)}${'☆'.repeat(3 - victoryStars)}) !`}
          stats={[
            { label: 'Score Final', value: score, color: '#39FF14' },
            { label: 'Étoiles', value: `${victoryStars}/3`, color: '#facc15' }
          ]}
          onRestart={() => { setLevelVictory(false); initGame(); }}
          restartText="🔄 Rejouer"
          onContinue={() => { setLevelVictory(false); initGame(); }}
          continueText={currentLevelIndex < ADVENTURE_LEVELS.length ? 'Chapitre Suivant ➔' : 'Rejouer'}
          onBack={isIntermission ? onBack : (onBack || (() => { setLevelVictory(false); setShowLevelSelect(true); }))}
          backText="Carte 🗺️"
          isIntermission={isIntermission}
          onIntermissionComplete={onIntermissionComplete}
          onIntermissionRequest={onIntermissionRequest}
          upcomingIntermission={upcomingIntermission}
          onSelectUpcomingIntermission={onSelectUpcomingIntermission}
          onShuffleUpcomingIntermission={onShuffleUpcomingIntermission}
          intermissionConfig={intermissionConfig}
          intermissionGames={intermissionGames}
        />

        {/* Modal Sélecteur des 10 Chapitres Aventure */}
        {showLevelSelect && (
          <div style={levelModalOverlayStyle}>
            <div style={levelModalContentStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ margin: 0, color: '#38BDF8', fontFamily: 'Orbitron, sans-serif', fontSize: '15px' }}>
                  🗺️ CARTE DES 10 CHAPITRES
                </h3>
                <button
                  onClick={() => setShowLevelSelect(false)}
                  style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: '18px', cursor: 'pointer' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
                {ADVENTURE_LEVELS.map(lvl => {
                  const isCurrent = currentLevelIndex === lvl.id;
                  const stars = starsMap[lvl.id] || 0;
                  return (
                    <div
                      key={lvl.id}
                      onClick={() => {
                        setCustomizations(prev => {
                          const next = { ...prev, mode: 'arcade', level: lvl.id };
                          updateGameConfig('blockfantasy', 'customizations', next);
                          return next;
                        });
                        setShowLevelSelect(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        background: isCurrent ? 'rgba(56, 189, 248, 0.18)' : 'rgba(255, 255, 255, 0.04)',
                        border: isCurrent ? '1.5px solid #38BDF8' : '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '8px',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '18px' }}>{lvl.icon}</span>
                        <div>
                          <div style={{ fontWeight: 'bold', fontSize: '11px', color: '#fff', fontFamily: 'Orbitron, sans-serif' }}>
                            {lvl.id}. {lvl.title}
                          </div>
                          <div style={{ fontSize: '9px', color: '#94a3b8' }}>
                            {lvl.subtitle} • {lvl.difficultyText}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontSize: '13px' }}>
                        {stars > 0 ? '⭐'.repeat(stars) : <span style={{ color: '#64748b', fontSize: '10px' }}>Non joué</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div style={footerHelpStyle}>
          {isIntermission ? (
            <span>Atteignez l'objectif de {questGoal?.target || 1000} points pour valider l'entracte !</span>
          ) : (
            <span>Glissez les formes dans la grille. Complétez lignes et colonnes pour déclencher des combos !</span>
          )}
        </div>
      </div>

      <style>{`
        @keyframes floatUpScore {
          0% { transform: translate(-50%, -100%) scale(0.9); opacity: 1; }
          50% { transform: translate(-50%, -180%) scale(1.15); opacity: 1; }
          100% { transform: translate(-50%, -240%) scale(0.9); opacity: 0; }
        }
        @keyframes wobble {
          0%, 100% { transform: rotate(-4deg) scale(0.92); }
          50% { transform: rotate(4deg) scale(0.92); }
        }
        @keyframes anticipateGlowBeam {
          0% {
            filter: brightness(1.2) drop-shadow(0 0 6px #FACC15);
            box-shadow: inset 0 0 10px rgba(250, 204, 21, 0.8), 0 0 14px rgba(250, 204, 21, 0.7);
          }
          100% {
            filter: brightness(1.8) drop-shadow(0 0 14px #FFFFFF);
            box-shadow: inset 0 0 16px rgba(255, 255, 255, 0.95), 0 0 24px rgba(250, 204, 21, 1);
          }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        .screen-shake {
          animation: shake 0.32s cubic-bezier(.36,.07,.19,.97) both;
        }
        @keyframes shake {
          10%, 90% { transform: translate3d(-1px, 0, 0); }
          20%, 80% { transform: translate3d(2px, 0, 0); }
          30%, 50%, 70% { transform: translate3d(-3px, 0, 0); }
          40%, 60% { transform: translate3d(3px, 0, 0); }
        }
        .grid-cell {
          width: 100%;
          height: 100%;
          border-radius: 4px;
          transition: background-color 0.08s, border-color 0.08s, transform 0.1s;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          user-select: none;
        }
        .hammer-target {
          cursor: crosshair !important;
          animation: blink 0.8s infinite alternate;
        }
        .compact-action-btn {
          position: relative;
          font-size: 18px;
          width: 38px;
          height: 38px;
          padding: 0 !important;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px !important;
          background: rgba(59, 130, 246, 0.12);
          border: 1px solid #3b82f6;
          box-shadow: 0 2px 6px rgba(59, 130, 246, 0.15);
          transition: all 0.15s ease;
        }
      `}</style>
    </>
  );
}

const containerStyle = { display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '420px', boxSizing: 'border-box', margin: '0 auto', padding: '4px 8px 6px 8px', maxHeight: '100dvh', overflow: 'hidden' };

// HUD Compact Styles
const compactHeaderStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '3px',
  width: '100%',
  background: 'rgba(255, 255, 255, 0.02)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '12px',
  padding: '4px 8px',
  boxSizing: 'border-box',
  marginBottom: '2px'
};

const smallIconBtnStyle = {
  padding: '4px 8px',
  fontSize: '12px',
  fontWeight: 'bold',
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.15)',
  borderRadius: '6px',
  cursor: 'pointer'
};

const modePillGroupStyle = {
  display: 'flex',
  background: 'rgba(0,0,0,0.35)',
  padding: '2px',
  borderRadius: '16px',
  border: '1px solid rgba(255,255,255,0.08)'
};

const modePillStyle = {
  padding: '3px 8px',
  fontSize: '10px',
  fontWeight: 'bold',
  fontFamily: 'Orbitron, sans-serif',
  borderRadius: '14px',
  cursor: 'pointer',
  transition: 'all 0.15s'
};

const inlineStatsStyle = {
  display: 'flex',
  gap: '8px',
  fontFamily: 'Orbitron, sans-serif',
  alignItems: 'center'
};

const compactChapterBadgeStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '5px',
  fontSize: '10px',
  fontFamily: 'Orbitron, sans-serif',
  background: 'rgba(56, 189, 248, 0.1)',
  border: '1px solid rgba(56, 189, 248, 0.3)',
  borderRadius: '6px',
  padding: '2px 8px',
  cursor: 'pointer'
};

const compactFeverContainerStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-end',
  gap: '2px',
  flex: 1,
  maxWidth: '140px'
};

const compactFeverOuterStyle = {
  position: 'relative',
  width: '100%',
  height: '5px',
  background: 'rgba(255,255,255,0.06)',
  borderRadius: '3px',
  overflow: 'hidden'
};

const compactFeverInnerStyle = {
  position: 'absolute',
  left: 0,
  top: 0,
  bottom: 0,
  borderRadius: '3px',
  transition: 'width 0.25s ease'
};

const compactActionsRowStyle = {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: '10px',
  width: '100%',
  marginTop: '2px'
};

const compactBadgeStyle = {
  position: 'absolute',
  top: '-4px',
  right: '-4px',
  background: '#39FF14',
  color: '#000',
  fontSize: '8px',
  fontWeight: 'bold',
  padding: '1px 4px',
  borderRadius: '8px',
  border: '1px solid #14151F',
  fontFamily: 'system-ui'
};

const boardWrapperStyle = { display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%', margin: '2px 0 6px 0' };
const gridContainerStyle = { position: 'relative', display: 'grid', gap: '3px', width: '100%', aspectRatio: '1 / 1', padding: '6px', boxSizing: 'border-box', overflow: 'hidden' };
const shelfContainerStyle = { display: 'flex', justifyContent: 'space-around', alignItems: 'center', width: '100%', height: '88px', margin: '2px 0', borderRadius: '12px', padding: '4px', boxSizing: 'border-box' };
const shelfSlotStyle = { display: 'flex', justifyContent: 'center', alignItems: 'center', width: '74px', height: '74px', transition: 'transform 0.2s', userSelect: 'none' };
const miniBlockContainerStyle = { display: 'flex', flexDirection: 'column', transform: 'scale(0.88)', transition: 'all 0.2s' };

// Overlays & Modals
const gridBlockedMessageOverlayStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(8, 6, 18, 0.45)',
  backdropFilter: 'blur(3.5px)',
  WebkitBackdropFilter: 'blur(3.5px)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 25,
  borderRadius: '8px',
  pointerEvents: 'none'
};

const bigBlockedTextStyle = {
  fontSize: 'clamp(24px, 2.6em, 34px)',
  fontWeight: '900',
  fontFamily: 'Orbitron, sans-serif',
  color: '#F43F5E',
  textShadow: '0 0 25px rgba(244, 63, 94, 0.95), 0 0 10px #000, 0 3px 6px #000',
  letterSpacing: '1px',
  textAlign: 'center',
  padding: '0 8px',
  lineHeight: '1.15',
  userSelect: 'none',
  textTransform: 'uppercase',
  maxWidth: '92%'
};

const underGridRescueContainerStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  width: '100%',
  maxWidth: '420px',
  margin: '6px auto 8px auto',
  padding: '8px 12px',
  background: 'rgba(15, 23, 42, 0.9)',
  border: '1px solid rgba(244, 63, 94, 0.45)',
  borderRadius: '12px',
  boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
  animation: 'fadeIn 0.25s ease',
  boxSizing: 'border-box'
};

const largeRescueBtnStyle = {
  padding: '8px 14px',
  fontSize: '18px',
  fontWeight: 'bold',
  fontFamily: 'Orbitron, sans-serif',
  borderRadius: '10px',
  border: '1.5px solid',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  boxShadow: '0 3px 10px rgba(0,0,0,0.4)',
  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
  width: '100%',
  boxSizing: 'border-box'
};

const overlayStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10, 8, 19, 0.94)', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', zIndex: 30, padding: '20px', textAlign: 'center', backdropFilter: 'blur(6px)' };
const victoryTitleStyle = { fontFamily: 'Orbitron, sans-serif', fontSize: '22px', color: '#39FF14', textShadow: '0 0 12px #39FF14', fontWeight: 'bold', marginBottom: '4px' };
const descStyle = { color: '#ffffff', fontSize: '12px', marginBottom: '12px' };
const statsReportStyle = { fontFamily: 'Orbitron, sans-serif', fontSize: '14px', color: '#ffffff', marginBottom: '14px' };
const overlayBtnStyle = { padding: '8px 16px', fontSize: '12px', border: '2px solid #39FF14', background: 'transparent', color: '#39FF14', boxShadow: '0 0 10px rgba(57, 255, 20, 0.25)', cursor: 'pointer', borderRadius: '8px', fontFamily: 'Orbitron, sans-serif' };
const footerHelpStyle = { marginTop: '2px', fontSize: '10px', color: '#8e8a9f', textAlign: 'center', lineHeight: '1.3' };

const levelModalOverlayStyle = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.82)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '16px' };
const levelModalContentStyle = { background: '#111827', border: '1.5px solid #38BDF8', borderRadius: '16px', padding: '16px', width: '100%', maxWidth: '400px', boxShadow: '0 0 25px rgba(56, 189, 248, 0.3)' };
