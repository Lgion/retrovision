import { useState, useEffect, useCallback } from 'react';
import GameHeader from '../components/GameHeader';
import GameIntro from '../components/GameIntro';
import IntermissionHeader from '../components/IntermissionHeader';
import GameVictoryOverlay from '../components/GameVictoryOverlay';
import { sound } from '../utils/sound';
import { storage } from '../utils/storage';
import { getGameConfig, updateGameConfig } from '../utils/config';
import { haptic } from '../utils/haptics';
import { randomChoice, shuffle } from '../utils/commonUtils';
import { useConfirm } from '../components/ConfirmContext';
import MotsFlottantsCollection from './MotsFlottantsCollection';

// Dictionnaire de mots réconfortants et apaisants
const VOCABULARY = [
  'ZEN', 'PAIX', 'CALME', 'FLEUR', 'LUNE', 'JOIE', 'VENT', 'EAU', 'DOUX',
  'SOLEIL', 'JARDIN', 'ETOILE', 'NATURE', 'SEREIN', 'LUMIERE', 'HARMONIE',
  'AUBE', 'AIR', 'ARBRE', 'BEAU', 'BIEN', 'BOIS', 'BRISE', 'CIEL', 'COEUR',
  'NUAGE', 'ONDE', 'OR', 'PUR', 'REPOS', 'ROSE', 'SAGE', 'SAIN', 'LENT',
  'LIRE', 'MER', 'MIEL', 'MUR', 'NID', 'NUIT', 'OISEAU', 'OMBRE', 'ORME',
  'PLUME', 'PONT', 'PORT', 'PRE', 'RAYON', 'RIVE', 'ROCHE', 'SABLE',
  'SAUGE', 'SOIE', 'SOURCE', 'SUD', 'TENDRE', 'TIEDE', 'TOIT', 'AILE',
  'ALOE', 'AMOUR', 'ANGE', 'AURA', 'AZUR', 'BAIN', 'BASE', 'BON', 'BRIN',
  'CIME', 'CLAIR', 'CHAUD', 'CHARME', 'CHANT', 'CYGNE', 'DEDANS', 'DORER',
  'ECLAT', 'ECUME', 'ELAN', 'EMBRUN', 'ESPRIT', 'ESSOR', 'FAUNE', 'FEE',
  'FLOT', 'FLUX', 'FORET', 'FRAIS', 'FRUIT', 'GRACE', 'GRAIN', 'HERBE',
  'HIVER', 'IODE', 'IRIS', 'JADE', 'JOUR', 'LAC', 'LAINE', 'LENTE',
  'LOIN', 'LOTUS', 'LOUP', 'MAGIE', 'MARE', 'MATIN', 'MENTHE', 'MIEUX',
  'MONT', 'MOUSSE', 'MUSE', 'NAGE', 'NEIGE', 'NOBLE', 'NORD', 'OASIS',
  'OCEAN', 'OEIL', 'OPALE', 'ORANGE', 'OUATE', 'OUEST', 'PARC', 'PHARE',
  'PIN', 'PLAGE', 'PLUIE', 'POEME', 'POESIE', 'POMME', 'POSER', 'PRIERE',
  'RADE', 'RAME', 'REVE', 'RIRE', 'ROSEAU', 'ROUGE', 'SAISON', 'SALON',
  'SAPIN', 'SAUT', 'SENS', 'SIESTE', 'SIGNE', 'SOIN', 'SON', 'SUCRE',
  'TEMPS', 'TERRE', 'THE', 'TOILE', 'TRONC', 'UNI', 'VAGUE', 'VAL',
  'VASTE', 'VERT', 'VIE', 'VIGNE', 'VOIE', 'VOILE', 'VOL', 'VOLER',
  'VRAI', 'VUE', 'AIMER', 'DOUCE', 'AMIS', 'SOURIRE', 'RIANT', 'LUEUR',
  'REVER', 'CHANTE', 'CALIN', 'BEAUTE', 'LOUER', 'VITAL', 'TISSU',
  'CANDEUR', 'ASTRE', 'PERLE', 'RUBIS', 'ONDEE', 'GIVRE', 'GLACE', 'FLAMME', 'FEU'
];
const VOCABULARY_BY_CATEGORY = {
  douceur: [
    'PAIX', 'CALME', 'FLEUR', 'JOIE', 'DOUX', 'SEREIN', 'HARMONIE', 'AMOUR', 'ANGE',
    'AURA', 'BEAUTE', 'CANDEUR', 'DOUCE', 'SOURIRE', 'CALIN', 'REPOS', 'TENDRE', 'REVE', 'POESIE'
  ],
  nature: [
    'FLEUR', 'VENT', 'EAU', 'JARDIN', 'ARBRE', 'BOIS', 'BRISE', 'FORET', 'HERBE',
    'LOTUS', 'MOUSSE', 'OCEAN', 'PLAGE', 'PLUIE', 'ROSEAU', 'SAPIN', 'TERRE', 'VAGUE', 'VAL', 'SOURCE'
  ],
  cosmos: [
    'LUNE', 'SOLEIL', 'ETOILE', 'LUMIERE', 'AUBE', 'CIEL', 'NUAGE', 'AZUR', 'CLAIR',
    'JOUR', 'MATIN', 'NUIT', 'RAYON', 'ASTRE', 'LUEUR', 'ECLAT', 'FLAMME', 'OR', 'OPALE'
  ],
  tous: VOCABULARY
};

const MOTS_THEMES = {
  washi: {
    id: 'washi',
    name: 'Papier Washi',
    pageBg: 'radial-gradient(ellipse at 50% 15%, #fdfbf7 0%, #f5efe6 50%, #e8decb 100%)',
    containerBg: 'rgba(255, 253, 249, 0.94)',
    containerBorder: 'rgba(217, 196, 169, 0.75)',
    containerShadow: '0 16px 40px rgba(180, 150, 110, 0.18), inset 0 1px 0 rgba(255,255,255,0.9)',
    accentColor: '#c2410c',
    leftAnchor: '#c2410c',
    instructionBg: 'linear-gradient(135deg, rgba(254, 243, 199, 0.9) 0%, rgba(253, 230, 138, 0.6) 100%)',
    instructionBorder: '#f59e0b',
    instructionColor: '#92400e',
    cellBg: 'linear-gradient(180deg, #ffffff 0%, #faf6f0 100%)',
    cellBorder: '#e2d7c5',
    cellBorderBottom: '#bfae96',
    cellColor: '#292524',
    startCellBg: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
    startCellBorder: '#c2410c',
    startCellColor: '#ffffff',
    startCellShadow: '0 0 18px rgba(234, 88, 12, 0.65), 0 4px 10px rgba(0,0,0,0.15)',
    foundCellBg: 'linear-gradient(135deg, #86efac 0%, #22c55e 100%)',
    foundCellBorder: '#16a34a',
    foundCellColor: '#052e16',
    foundCellShadow: '0 3px 12px rgba(34, 197, 94, 0.45)',
    wordTagBg: 'linear-gradient(135deg, #ffffff 0%, #faf5ef 100%)',
    wordTagBorder: '#d97706',
    wordTagColor: '#78350f',
    wordTagFoundBg: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    wordTagFoundColor: '#ffffff'
  },
  emerald: {
    id: 'emerald',
    name: 'Jardin d’Émeraude',
    pageBg: 'radial-gradient(ellipse at 50% 15%, #f0fdf4 0%, #dcfce7 45%, #bbf7d0 100%)',
    containerBg: 'rgba(255, 255, 255, 0.95)',
    containerBorder: 'rgba(134, 239, 172, 0.8)',
    containerShadow: '0 16px 40px rgba(16, 185, 129, 0.16), inset 0 1px 0 rgba(255,255,255,0.95)',
    accentColor: '#059669',
    leftAnchor: '#10b981',
    instructionBg: 'linear-gradient(135deg, rgba(209, 250, 229, 0.95) 0%, rgba(167, 243, 208, 0.6) 100%)',
    instructionBorder: '#10b981',
    instructionColor: '#065f46',
    cellBg: 'linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%)',
    cellBorder: '#bbf7d0',
    cellBorderBottom: '#86efac',
    cellColor: '#064e3b',
    startCellBg: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
    startCellBorder: '#047857',
    startCellColor: '#ffffff',
    startCellShadow: '0 0 18px rgba(5, 150, 105, 0.65), 0 4px 10px rgba(0,0,0,0.12)',
    foundCellBg: 'linear-gradient(135deg, #6ee7b7 0%, #10b981 100%)',
    foundCellBorder: '#047857',
    foundCellColor: '#ffffff',
    foundCellShadow: '0 3px 12px rgba(16, 185, 129, 0.45)',
    wordTagBg: 'linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)',
    wordTagBorder: '#10b981',
    wordTagColor: '#065f46',
    wordTagFoundBg: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
    wordTagFoundColor: '#ffffff'
  },
  slate: {
    id: 'slate',
    name: 'Ardoise Nocturne',
    pageBg: 'radial-gradient(ellipse at 50% 15%, #1e293b 0%, #0f172a 60%, #020617 100%)',
    containerBg: 'rgba(30, 41, 59, 0.92)',
    containerBorder: 'rgba(71, 85, 105, 0.85)',
    containerShadow: '0 20px 50px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255,255,255,0.12)',
    accentColor: '#38bdf8',
    leftAnchor: '#38bdf8',
    instructionBg: 'linear-gradient(135deg, rgba(30, 41, 59, 0.98) 0%, rgba(15, 23, 42, 0.95) 100%)',
    instructionBorder: '#0284c7',
    instructionColor: '#bae6fd',
    cellBg: 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
    cellBorder: '#475569',
    cellBorderBottom: '#0f172a',
    cellColor: '#f8fafc',
    startCellBg: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
    startCellBorder: '#0ea5e9',
    startCellColor: '#ffffff',
    startCellShadow: '0 0 20px rgba(56, 189, 248, 0.85), 0 4px 12px rgba(0,0,0,0.4)',
    foundCellBg: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
    foundCellBorder: '#34d399',
    foundCellColor: '#ffffff',
    foundCellShadow: '0 0 16px rgba(16, 185, 129, 0.7)',
    wordTagBg: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    wordTagBorder: '#38bdf8',
    wordTagColor: '#7dd3fc',
    wordTagFoundBg: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
    wordTagFoundColor: '#ffffff'
  },
  sunset: {
    id: 'sunset',
    name: 'Coucher de Soleil',
    pageBg: 'radial-gradient(ellipse at 50% 15%, #fff1f2 0%, #ffe4e6 40%, #fed7aa 100%)',
    containerBg: 'rgba(255, 255, 255, 0.94)',
    containerBorder: 'rgba(251, 146, 60, 0.65)',
    containerShadow: '0 16px 40px rgba(244, 63, 94, 0.18), inset 0 1px 0 rgba(255,255,255,0.95)',
    accentColor: '#e11d48',
    leftAnchor: '#f43f5e',
    instructionBg: 'linear-gradient(135deg, rgba(255, 228, 230, 0.95) 0%, rgba(254, 215, 170, 0.7) 100%)',
    instructionBorder: '#f43f5e',
    instructionColor: '#9f1239',
    cellBg: 'linear-gradient(180deg, #ffffff 0%, #fff1f2 100%)',
    cellBorder: '#fecdd3',
    cellBorderBottom: '#f43f5e',
    cellColor: '#881337',
    startCellBg: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
    startCellBorder: '#be123c',
    startCellColor: '#ffffff',
    startCellShadow: '0 0 18px rgba(225, 29, 72, 0.65), 0 4px 10px rgba(0,0,0,0.15)',
    foundCellBg: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    foundCellBorder: '#b45309',
    foundCellColor: '#ffffff',
    foundCellShadow: '0 3px 12px rgba(217, 119, 6, 0.45)',
    wordTagBg: 'linear-gradient(135deg, #ffffff 0%, #fff1f2 100%)',
    wordTagBorder: '#fb7185',
    wordTagColor: '#9f1239',
    wordTagFoundBg: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
    wordTagFoundColor: '#ffffff'
  }
};

const ENCOURAGEMENTS = [
  "Votre regard balaie les lettres avec calme et fluidité.",
  "Chaque mot révélé stimule agréablement votre lecture.",
  "Votre esprit s'oriente avec précision de gauche à droite.",
  "Bravo pour cette belle recherche lexicale !"
];

// Générateur de grille avec insertion de mots horizontaux et verticaux
const generateWordGrid = (wordsToPlace, size = 6) => {
  const grid = Array.from({ length: size }, () => Array(size).fill(''));
  const placedWords = [];

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  wordsToPlace.forEach((word) => {
    let placed = false;
    let attempts = 0;

    while (!placed && attempts < 100) {
      attempts++;
      const isHorizontal = Math.random() < 0.6; // Favorise l'orientation horizontale de lecture
      const wordLen = word.length;

      if (isHorizontal) {
        const r = Math.floor(Math.random() * size);
        const c = Math.floor(Math.random() * (size - wordLen + 1));
        let canPlace = true;

        for (let i = 0; i < wordLen; i++) {
          if (grid[r][c + i] !== '' && grid[r][c + i] !== word[i]) {
            canPlace = false;
            break;
          }
        }

        if (canPlace) {
          const cells = [];
          for (let i = 0; i < wordLen; i++) {
            grid[r][c + i] = word[i];
            cells.push({ r, c: c + i });
          }
          placedWords.push({ word, cells, found: false });
          placed = true;
        }
      } else {
        const r = Math.floor(Math.random() * (size - wordLen + 1));
        const c = Math.floor(Math.random() * size);
        let canPlace = true;

        for (let i = 0; i < wordLen; i++) {
          if (grid[r + i][c] !== '' && grid[r + i][c] !== word[i]) {
            canPlace = false;
            break;
          }
        }

        if (canPlace) {
          const cells = [];
          for (let i = 0; i < wordLen; i++) {
            grid[r + i][c] = word[i];
            cells.push({ r: r + i, c });
          }
          placedWords.push({ word, cells, found: false });
          placed = true;
        }
      }
    }
  });

  // Remplissage des cases restantes avec des lettres aléatoires
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
      }
    }
  }

  return { grid, placedWords };
};

export default function MotsFlottants({
  onBack,
  onScoreSave,
  onLaunchIntermission,
  isIntermission = false,
  intermissionDifficulty = 'facile',
  intermissionConfig,
  onIntermissionComplete,
  onIntermissionRequest,
  replaySameIntermission,
  onToggleReplaySameIntermission,
  upcomingIntermission,
  onSelectUpcomingIntermission,
  onShuffleUpcomingIntermission,
  intermissionGames,
  skipIntro = false
}) {
  const confirm = useConfirm();
  const [showIntro, setShowIntro] = useState(!skipIntro && !isIntermission);
  const [showCollection, setShowCollection] = useState(false);
  const [themeId, setThemeId] = useState(() => getGameConfig('motsflottants', 'theme', 'washi'));
  const [vocabCategory, setVocabCategory] = useState('tous');
  const [difficulty] = useState(() => {
    if (isIntermission) return intermissionDifficulty || 'facile';
    return storage.getItem('retrovision_mots_diff', 'moyen') || 'moyen';
  });

  const gridSize = difficulty === 'facile' ? 5 : 6;
  // En mode entracte (jeu à score), le nombre de mots cibles est configuré via intermissionConfig (défaut 2 mots)
  const configuredTarget = isIntermission
    ? Number(intermissionConfig?.motsflottants?.target) || (difficulty === 'facile' ? 2 : 3)
    : 3;
  const wordsCount = Math.max(1, Math.min(5, configuredTarget));

  const [boardData, setBoardData] = useState(() => {
    const selected = shuffle(VOCABULARY.filter((w) => w.length <= gridSize)).slice(0, wordsCount);
    return generateWordGrid(selected, gridSize);
  });

  const [selectedStart, setSelectedStart] = useState(null); // { r, c }
  const [foundWords, setFoundWords] = useState([]);
  const [isWon, setIsWon] = useState(false);
  const [encouragement, setEncouragement] = useState('');

  // Initialisation d'une nouvelle grille
  const initGame = useCallback((cat = vocabCategory) => {
    const pool = (cat && VOCABULARY_BY_CATEGORY[cat]) ? VOCABULARY_BY_CATEGORY[cat] : VOCABULARY;
    const selected = shuffle(pool.filter((w) => w.length <= gridSize)).slice(0, wordsCount);
    setBoardData(generateWordGrid(selected, gridSize));
    setSelectedStart(null);
    setFoundWords([]);
    setIsWon(false);
    setEncouragement('');
  }, [gridSize, wordsCount, vocabCategory]);

  useEffect(() => {
    if (!showIntro) {
      const timer = setTimeout(() => {
        initGame();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [showIntro, initGame]);

  // Clic sur une case (sélection en 2 taps : premier tap = début, second tap = fin)
  const handleCellClick = (r, c) => {
    if (isWon) return;

    haptic.tap();

    if (!selectedStart) {
      // 1er tap : point de départ
      setSelectedStart({ r, c });
      sound.playClick();
      return;
    }

    // 2ème tap : vérification de la sélection linéaire
    const start = selectedStart;
    setSelectedStart(null);

    // Vérifier si le mot sélectionné correspond à l'un des mots placés
    const matchedWord = boardData.placedWords.find((item) => {
      if (foundWords.includes(item.word)) return false;
      const firstCell = item.cells[0];
      const lastCell = item.cells[item.cells.length - 1];

      // Vérification dans les deux sens (début->fin ou fin->début)
      const forwardMatch =
        start.r === firstCell.r && start.c === firstCell.c && r === lastCell.r && c === lastCell.c;
      const backwardMatch =
        start.r === lastCell.r && start.c === lastCell.c && r === firstCell.r && c === firstCell.c;

      return forwardMatch || backwardMatch;
    });

    if (matchedWord) {
      // Mot trouvé !
      sound.playScore();
      const updatedFound = [...foundWords, matchedWord.word];
      setFoundWords(updatedFound);

      if (updatedFound.length >= boardData.placedWords.length) {
        // Victoire finale !
        setIsWon(true);
        sound.playSudokuSuccess();
        setEncouragement(randomChoice(ENCOURAGEMENTS));
        if (onScoreSave) onScoreSave('motsflottants', updatedFound.length * 100);

        if (isIntermission && replaySameIntermission) {
          if (onToggleReplaySameIntermission) onToggleReplaySameIntermission(false);
          setTimeout(() => initGame(), 1000);
        }
      }
    } else {
      sound.playClick();
    }
  };

  const handleBackWithConfirm = async () => {
    if (foundWords.length > 0) {
      if (confirm) {
        const ok = await confirm({
          title: 'Quitter Mots Flottants ?',
          message: 'Voulez-vous vraiment retourner à l\'accueil ?',
          confirmText: 'Oui, quitter',
          cancelText: 'Continuer à jouer',
          confirmVariant: 'danger'
        });
        if (ok) onBack();
      } else {
        onBack();
      }
    } else {
      onBack();
    }
  };

  // Cellules appartenant à des mots trouvés
  const isCellFound = (r, c) => {
    return boardData.placedWords.some(
      (item) => foundWords.includes(item.word) && item.cells.some((cell) => cell.r === r && cell.c === c)
    );
  };

  const currentTheme = MOTS_THEMES[themeId] || MOTS_THEMES.washi;
  const progressRatio = Math.min(1, foundWords.length / (boardData.placedWords.length || 1));

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        minHeight: '100vh',
        boxSizing: 'border-box',
        padding: '16px',
        color: currentTheme.cellColor,
        background: currentTheme.pageBg,
        fontFamily: "'Outfit', 'Inter', system-ui, -apple-system, sans-serif",
        position: 'relative',
        transition: 'background 0.4s ease'
      }}
    >
      {/* Animation d'Intro avec bouton "JOUER" */}
      {showIntro && !isIntermission && (
        <GameIntro
          gameName="Mots Flottants"
          icon="📖"
          colors={[currentTheme.accentColor, '#0d9488', '#16a34a']}
          onComplete={() => setShowIntro(false)}
        />
      )}

      {/* Repère d'ancrage visuel gauche - Ligne solide sobre et lumineuse */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          width: '6px',
          background: currentTheme.leftAnchor,
          boxShadow: `0 0 12px ${currentTheme.leftAnchor}88`,
          zIndex: 40,
          pointerEvents: 'none'
        }}
      />

      <div style={{ width: '100%', maxWidth: '640px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {showCollection && (
          <MotsFlottantsCollection
            currentSelections={{
              theme: themeId,
              category: vocabCategory
            }}
            onSelect={(catKey, itemId) => {
              if (catKey === 'theme') {
                setThemeId(itemId);
                updateGameConfig('motsflottants', 'theme', itemId);
              } else if (catKey === 'category') {
                setVocabCategory(itemId);
                initGame(itemId);
              }
            }}
            onClose={() => setShowCollection(false)}
          />
        )}
        {/* En-tête : Intermission ou Standard avec sélecteur de thème intégré */}
        {isIntermission ? (
          <IntermissionHeader
            instructionText={`Trouvez les ${boardData.placedWords.length} mots cibles pour réussir l'entracte ! (${foundWords.length}/${boardData.placedWords.length})`}
            onRestart={initGame}
            onOtherGame={onIntermissionRequest}
            onSkip={() => onIntermissionComplete && onIntermissionComplete(false)}
            replaySame={replaySameIntermission}
            onToggleReplaySame={onToggleReplaySameIntermission}
            progress={progressRatio}
          />
        ) : (
          <GameHeader
            title="MOTS FLOTTANTS"
            subtitle="Exploration visuelle & mots doux"
            onBack={handleBackWithConfirm}
            onRestart={initGame}
            restartTitle="Nouvelle Grille"
            onShop={() => setShowCollection(true)}
            showShop={true}
            gameId="motsflottants"
            onChangeTheme={(newTheme) => {
              setThemeId(newTheme);
              updateGameConfig('motsflottants', 'theme', newTheme);
            }}
            onLaunchIntermission={onLaunchIntermission}
          />
        )}

        {/* Indication de jeu dynamique directement sous le header */}
        <div
          style={{
            fontSize: '0.86rem',
            color: currentTheme.instructionColor,
            background: currentTheme.instructionBg,
            padding: '8px 18px',
            borderRadius: '24px',
            border: `1.5px solid ${currentTheme.instructionBorder}`,
            textAlign: 'center',
            margin: '10px auto 14px auto',
            maxWidth: '460px',
            fontWeight: '700',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
            letterSpacing: '0.02em'
          }}
        >
          ✨ Touchez la première lettre du mot puis la dernière pour valider.
        </div>

        {/* Grille de lettres (Style Tuiles tactiles 3D avec ancre gauche et couleurs de thème) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
            gap: '9px',
            width: '100%',
            maxWidth: '460px',
            margin: '0 auto 16px auto',
            padding: '14px',
            background: currentTheme.containerBg,
            backdropFilter: 'blur(10px)',
            borderRadius: '20px',
            border: `2px solid ${currentTheme.containerBorder}`,
            borderLeft: `6px solid ${currentTheme.leftAnchor}`,
            boxShadow: currentTheme.containerShadow,
            boxSizing: 'border-box'
          }}
        >
          {boardData.grid.map((row, r) =>
            row.map((letter, c) => {
              const isStart = selectedStart && selectedStart.r === r && selectedStart.c === c;
              const isDiscovered = isCellFound(r, c);

              let cellBg = currentTheme.cellBg;
              let cellBorder = currentTheme.cellBorder;
              let cellBorderBottom = currentTheme.cellBorderBottom;
              let cellColor = currentTheme.cellColor;
              let cellShadow = `0 3px 0 ${cellBorderBottom}, 0 4px 8px rgba(0,0,0,0.06)`;
              let transform = 'none';

              if (isDiscovered) {
                cellBg = currentTheme.foundCellBg;
                cellBorder = currentTheme.foundCellBorder;
                cellBorderBottom = currentTheme.foundCellBorder;
                cellColor = currentTheme.foundCellColor;
                cellShadow = currentTheme.foundCellShadow;
                transform = 'scale(1.02)';
              } else if (isStart) {
                cellBg = currentTheme.startCellBg;
                cellBorder = currentTheme.startCellBorder;
                cellBorderBottom = currentTheme.startCellBorder;
                cellColor = currentTheme.startCellColor;
                cellShadow = currentTheme.startCellShadow;
                transform = 'scale(1.08) translateY(-2px)';
              }

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  disabled={isWon}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    aspectRatio: '1 / 1',
                    minHeight: '52px',
                    borderRadius: '11px',
                    border: `1.5px solid ${cellBorder}`,
                    borderBottom: `3.5px solid ${cellBorderBottom}`,
                    background: cellBg,
                    color: cellColor,
                    fontSize: '22px',
                    fontFamily: "'Outfit', 'Inter', system-ui, sans-serif",
                    fontWeight: '900',
                    cursor: isWon ? 'default' : 'pointer',
                    boxShadow: cellShadow,
                    transform,
                    transition: 'transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, background 0.2s ease, border-color 0.2s ease',
                    outline: 'none',
                    userSelect: 'none'
                  }}
                  aria-label={`Lettre ${letter}, ligne ${r + 1}, colonne ${c + 1}`}
                >
                  {letter}
                </button>
              );
            })
          )}
        </div>

        {/* Mots à découvrir : tout en bas de l'écran avec le moins de texte possible */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            width: '100%',
            maxWidth: '460px',
            margin: '0 auto 16px auto'
          }}
        >
          {boardData.placedWords.map((item) => {
            const isDiscovered = foundWords.includes(item.word);

            return (
              <div
                key={item.word}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 18px',
                  borderRadius: '20px',
                  fontSize: '15px',
                  fontWeight: '900',
                  fontFamily: "'Outfit', 'Inter', system-ui, sans-serif",
                  letterSpacing: '0.08em',
                  background: isDiscovered
                    ? currentTheme.wordTagFoundBg
                    : currentTheme.wordTagBg,
                  color: isDiscovered
                    ? currentTheme.wordTagFoundColor
                    : currentTheme.wordTagColor,
                  border: `2px solid ${isDiscovered ? currentTheme.foundCellBorder : currentTheme.wordTagBorder}`,
                  boxShadow: isDiscovered
                    ? currentTheme.foundCellShadow
                    : '0 3px 10px rgba(0, 0, 0, 0.08)',
                  transform: isDiscovered ? 'scale(1.03)' : 'none',
                  transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
                  userSelect: 'none'
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: '900' }}>{isDiscovered ? '✓' : '•'}</span>
                <span style={{ textDecoration: isDiscovered ? 'line-through' : 'none' }}>
                  {item.word}
                </span>
              </div>
            );
          })}
        </div>

        {/* Unified Victory Overlay */}
        <GameVictoryOverlay
          isOpen={isWon}
          gameKey="motsflottants"
          score={foundWords.length * 100}
          title="MOTS RETROUVÉS !"
          badgeIcon="🌸"
          subtitle={encouragement || "Bravo ! Tous les mots cachés ont été retrouvés avec sérénité."}
          stats={[
            { label: 'Mots trouvés', value: `${foundWords.length}/${boardData.placedWords.length}`, color: '#10b981' },
            { label: 'Score', value: foundWords.length * 100, color: '#38bdf8' }
          ]}
          onRestart={initGame}
          restartText="🔄 Rejouer"
          onContinue={initGame}
          continueText="Nouvelle Grille ➔"
          onBack={onBack}
          backText="← Retour au Hub"
          isIntermission={isIntermission}
          onIntermissionComplete={onIntermissionComplete}
          onIntermissionRequest={onIntermissionRequest}
          upcomingIntermission={upcomingIntermission}
          onSelectUpcomingIntermission={onSelectUpcomingIntermission}
          onShuffleUpcomingIntermission={onShuffleUpcomingIntermission}
          intermissionConfig={intermissionConfig}
          intermissionGames={intermissionGames}
        />
      </div>
    </div>
  );
}
