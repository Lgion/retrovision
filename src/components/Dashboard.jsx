import React, { useState, useMemo } from 'react';
import { sound } from '../utils/sound';
import { getStats, saveStats, resetAllStats, getRecommendation } from '../utils/stats';
import { getConfigs, saveConfigs, resetAllConfigs } from '../utils/config';
import { storage } from '../utils/storage';
import { useConfirm } from './ConfirmContext';
import KindWordsBanner from './KindWordsBanner';

export default function Dashboard({ onSelectGame, statsUpdated, onOpenIntermissionSettings }) {
  const [profileName, setProfileName] = useState(() => {
    return storage.getItem('retrovision_player_name', 'PATIENT_READY') || 'PATIENT_READY';
  });
  const [isEditingName, setIsEditingName] = useState(false);
  const [avatar, setAvatar] = useState(() => {
    return storage.getItem('retrovision_player_avatar', '✦') || '✦';
  });
  const [muted, setMuted] = useState(sound.muted);

  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [recommendation, setRecommendation] = useState(null);

  // Dérivation directe des statistiques synchronisées avec statsUpdated
  const stats = useMemo(() => {
    if (statsUpdated !== undefined) {
      return getStats();
    }
    return getStats();
  }, [statsUpdated]);

  // Dérivation dynamique des high scores pour les trophées (DRY)
  const highScores = React.useMemo(() => {
    const scores = {};
    Object.entries(stats).forEach(([key, val]) => {
      scores[key] = val?.highScore || 0;
    });
    scores.grid2048 = stats['2048']?.highScore || 0;
    return scores;
  }, [stats]);

  const avatars = ['✦', '♥', '★', '●', '☘', '☾', '☀'];

  const totalPlays = Object.values(stats).reduce((acc, curr) => acc + (curr.plays || 0), 0);
  const totalWins = Object.values(stats).reduce((acc, curr) => acc + (curr.wins || 0), 0);
  const totalTime = Object.values(stats).reduce((acc, curr) => acc + (curr.timeSpent || 0), 0);

  const formatDuration = (ms) => {
    if (!ms || ms <= 0) return '0s';
    const totalSecs = Math.floor(ms / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    let result = '';
    if (hrs > 0) result += `${hrs}h `;
    if (mins > 0 || hrs > 0) result += `${mins}m `;
    result += `${secs}s`;
    return result;
  };

  const handleExport = () => {
    const unifiedProfile = {
      retrovision_profile_v1: true,
      player: {
        name: profileName,
        avatar: avatar
      },
      stats: stats,
      configs: getConfigs()
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(unifiedProfile, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `retrovision_profile_${profileName.toLowerCase()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    sound.playScore();
  };

  const handleImport = (e) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        try {
          const imported = JSON.parse(event.target.result);
          if (imported && typeof imported === 'object') {
            if (imported.retrovision_profile_v1) {
              // Unified new format
              if (imported.stats) saveStats(imported.stats);
              if (imported.configs) saveConfigs(imported.configs);
              if (imported.player) {
                if (imported.player.name) storage.setItem('retrovision_player_name', imported.player.name);
                if (imported.player.avatar) storage.setItem('retrovision_player_avatar', imported.player.avatar);
              }
            } else {
              // Backward compatibility for old stats-only file
              saveStats(imported);
            }
            window.location.reload();
          } else {
            alert("Format de fichier invalide.");
          }
        } catch {
          alert("Erreur lors de la lecture du fichier.");
        }
      };
    }
  };

  const confirm = useConfirm();

  const handleReset = async () => {
    const ok = await confirm({
      title: "Réinitialisation",
      message: "Êtes-vous sûr de vouloir réinitialiser toutes vos statistiques, préférences et historiques ? Cette action est irréversible.",
      confirmText: "Oui, tout réinitialiser",
      cancelText: "Annuler et conserver",
      confirmVariant: "danger"
    });
    if (ok) {
      resetAllStats();
      resetAllConfigs();
      storage.removeItem('retrovision_player_name');
      storage.removeItem('retrovision_player_avatar');
      window.location.reload();
    }
  };

  const handleRequestRecommendation = () => {
    sound.playPowerup();
    const rec = getRecommendation();
    setRecommendation(rec);
  };

  const handleNameSave = () => {
    setIsEditingName(false);
    if (!profileName.trim()) {
      setProfileName('PATIENT_READY');
      storage.setItem('retrovision_player_name', 'PATIENT_READY');
    } else {
      storage.setItem('retrovision_player_name', profileName.toUpperCase());
    }
    sound.playClick();
  };

  const handleAvatarChange = (selectedAvatar) => {
    setAvatar(selectedAvatar);
    storage.setItem('retrovision_player_avatar', selectedAvatar);
    sound.playClick();
  };

  const toggleMuted = () => {
    const newMuted = !sound.muted;
    sound.muted = newMuted;
    setMuted(newMuted);
    if (!newMuted) {
      sound.playScore();
    }
  };

  // Rehab focused achievements
  const achievementsList = [
    {
      id: 'mahjong_zen',
      title: 'Patience Infinie',
      desc: 'Résoudre une grille de Mahjong Zen',
      icon: '☘',
      unlocked: highScores.mahjong > 0,
      color: '#ffd700',
      textColor: '#b45309'
    },
    {
      id: 'water_sort',
      title: 'Maître Chimiste',
      desc: 'Trier entièrement les éprouvettes d\'eau',
      icon: '🧪',
      unlocked: highScores.water > 0,
      color: '#00ff7f',
      textColor: '#047857'
    },
    {
      id: 'ball_sort',
      title: 'Logique Sphérique',
      desc: 'Réussir un tri complet de billes',
      icon: '🔮',
      unlocked: highScores.ball > 0,
      color: '#ff007f',
      textColor: '#be123c'
    },
    {
      id: '2048_zen',
      title: 'Calculateur Calme',
      desc: 'Dépasser 512 points sur 2048 Zen',
      icon: '🧠',
      unlocked: highScores.grid2048 >= 512,
      color: '#00f0ff',
      textColor: '#0369a1'
    },
    {
      id: 'jigsaw',
      title: 'Artiste Zen',
      desc: 'Reconstituer un puzzle magique',
      icon: '🖼️',
      unlocked: highScores.jigsaw > 0,
      color: '#ffaa00',
      textColor: '#b45309'
    },
    {
      id: 'unblock',
      title: 'Évasion Logique',
      desc: 'Libérer le bloc rouge du labyrinthe',
      icon: '🧩',
      unlocked: highScores.unblock > 0,
      color: '#E53E3E',
      textColor: '#991b1b'
    },
    {
      id: 'freecell',
      title: 'Stratège Patient',
      desc: 'Résoudre une partie de FreeCell',
      icon: '🃏',
      unlocked: highScores.freecell > 0,
      color: '#eab308',
      textColor: '#854d0e'
    },
    {
      id: 'eightamerican_master',
      title: 'As du 8 Américain',
      desc: 'Remporter une partie de 8 Américain',
      icon: '8️⃣',
      unlocked: (highScores.eightamerican || 0) > 0,
      color: '#10b981',
      textColor: '#047857'
    },
    {
      id: 'mines',
      title: 'Démineur Expert',
      desc: 'Pacifier une zone minée',
      icon: '💣',
      unlocked: highScores.mines > 0,
      color: '#ef4444',
      textColor: '#991b1b'
    },
    {
      id: 'arrows',
      title: 'Robin des Bois',
      desc: 'Vider complètement un plateau de flèches',
      icon: '🎯',
      unlocked: highScores.arrows > 0,
      color: '#3b82f6',
      textColor: '#1e3a8a'
    },
    {
      id: 'hangman',
      title: 'Maître des Mots',
      desc: 'Résoudre une énigme du Pendu',
      icon: '🎈',
      unlocked: highScores.hangman > 0,
      color: '#8b5cf6',
      textColor: '#4c1d95'
    },
    {
      id: 'sudoku',
      title: 'Maître du Chiffre',
      desc: 'Résoudre une grille de Sudoku',
      icon: '🔢',
      unlocked: highScores.sudoku > 0,
      color: '#8b5cf6',
      textColor: '#4c1d95'
    },
    {
      id: 'blockfantasy_champion',
      title: 'Architecte Fantastique',
      desc: 'Dépasser 1000 points sur Block Fantasy',
      icon: '🧱',
      unlocked: highScores.blockfantasy >= 1000,
      color: '#39FF14',
      textColor: '#15803d'
    },
    {
      id: 'impossible13_champion',
      title: 'Le Nombre d\'Or',
      desc: 'Atteindre le nombre 13 sur Impossible 13',
      icon: '🌟',
      unlocked: highScores.impossible13 >= 13,
      color: '#EAB308',
      textColor: '#ca8a04'
    },
    {
      id: 'bubblecool_master',
      title: 'Maître Bulles',
      desc: 'Dépasser 1000 points sur Bubble Cool',
      icon: '🫧',
      unlocked: highScores.bubblecool >= 1000,
      color: '#38BDF8',
      textColor: '#0284C7'
    },
    {
      id: 'morpion_master',
      title: 'Maître du Morpion',
      desc: 'Remporter une partie de Morpion Néon',
      icon: '❌',
      unlocked: highScores.morpion > 0,
      color: '#00F0FF',
      textColor: '#0284c7'
    },
    {
      id: 'memory_master',
      title: 'Mémoire d\'Éléphant',
      desc: 'Compléter une grille de Paires Mémoire',
      icon: '🌸',
      unlocked: highScores.memory > 0,
      color: '#0284c7',
      textColor: '#0369a1'
    },
    {
      id: 'carillon_master',
      title: 'Carillonneur Zen',
      desc: 'Reproduire les mélodies du Carillon Céleste',
      icon: '🔔',
      unlocked: (highScores.carillon || 0) > 0,
      color: '#0284c7',
      textColor: '#0369a1'
    },
    {
      id: 'mots_master',
      title: 'Maître des Mots',
      desc: 'Découvrir les mots apaisants de Mots Flottants',
      icon: '📖',
      unlocked: (highScores.motsflottants || 0) > 0,
      color: '#0d9488',
      textColor: '#0f766e'
    },
    {
      id: 'tangram_master',
      title: 'Architecte Silhouettes',
      desc: 'Assembler une silhouette dans Tangram',
      icon: '🧩',
      unlocked: (highScores.tangram || 0) > 0,
      color: '#c2410c',
      textColor: '#9a3412'
    },
    {
      id: 'breaker_master',
      title: 'Maître Casse-Briques',
      desc: 'Défier les rebonds sur Casse-Briques',
      icon: '🧱',
      unlocked: (highScores.brickbreaker || 0) > 0,
      color: '#0284c7',
      textColor: '#0369a1'
    },
    {
      id: 'flappy_master',
      title: 'Aviateur Céleste',
      desc: 'Franchir les portes sur Flappy Zen',
      icon: '🚀',
      unlocked: (highScores.flappyneon || 0) > 0,
      color: '#0ea5e9',
      textColor: '#0284c7'
    },
    {
      id: 'snake_master',
      title: 'Onde Lumineuse',
      desc: 'Guider le serpent avec calme sur Snake Wave',
      icon: '🐍',
      unlocked: (highScores.snakewave || 0) > 0,
      color: '#10b981',
      textColor: '#047857'
    },
    {
      id: 'charlie_master',
      title: 'Œil de Lynx',
      desc: 'Triompher d’une manche dans Trouvez Charlie !',
      icon: '🕵️‍♂️',
      unlocked: (highScores.findcharlie || highScores.symbolquest || 0) > 0,
      color: '#ef4444',
      textColor: '#991b1b'
    },
    {
      id: 'wordmaster_champion',
      title: 'Plume d’Or',
      desc: 'Composer une phrase complète dans L’Atelier des Mots',
      icon: '✍️',
      unlocked: (highScores.wordmaster || 0) > 0,
      color: '#8b5cf6',
      textColor: '#5b21b6'
    }
  ];

  const games = [
    {
      id: 'mahjong',
      title: 'MAHJONG ZEN',
      desc: 'Retrouvez les paires de tuiles identiques libres. Conçu avec des formes colorées claires pour la rééducation visuelle.',
      highscore: highScores.mahjong,
      color: '#ffd700',
      textColor: '#b45309',
      icon: '🀄'
    },
    {
      id: 'water',
      title: 'TRI DE L\'EAU',
      desc: 'Transférez les liquides colorés d\'une fiole à l\'autre pour séparer les teintes. Idéal pour l\'anticipation cognitive.',
      highscore: highScores.water,
      color: '#00ff7f',
      textColor: '#047857',
      icon: '🧪'
    },
    {
      id: 'ball',
      title: 'TRI DE BILLES',
      desc: 'Répartissez les billes de couleur dans les éprouvettes correspondantes. Stimule la motricité fine et la planification.',
      highscore: highScores.ball,
      color: '#ff007f',
      textColor: '#be123c',
      icon: '🔮'
    },
    {
      id: '2048',
      title: '2048 ZEN',
      desc: 'Faites glisser les nombres identiques pour les fusionner. Un exercice calme de calcul et d\'orientation.',
      highscore: highScores.grid2048,
      color: '#00f0ff',
      textColor: '#0369a1',
      icon: '🧠'
    },
    {
      id: 'jigsaw',
      title: 'PUZZLE MAGIQUE',
      desc: 'Reconstituez de magnifiques images apaisantes en glissant les pièces. Idéal pour stimuler l\'orientation spatiale sans stress.',
      highscore: highScores.jigsaw,
      color: '#ffaa00',
      textColor: '#b45309',
      icon: '🖼️'
    },
    {
      id: 'unblock',
      title: 'DÉBLOQUE-MOI',
      desc: 'Faites glisser les blocs en bois pour libérer le chemin au bloc rouge. Excellent pour la vision spatiale et la logique.',
      highscore: highScores.unblock,
      color: '#E53E3E',
      textColor: '#991b1b',
      icon: '🧩'
    },
    {
      id: 'freecell',
      title: 'FREECELL',
      desc: 'Le célèbre jeu de cartes solitaire avec 4 cases libres et 4 modes (Zen 32 cartes, Facile, Classique et Expert). Sans chronomètre.',
      highscore: highScores.freecell,
      color: '#eab308',
      textColor: '#854d0e',
      icon: '🃏'
    },
    {
      id: 'eightamerican',
      title: 'LE 8 AMÉRICAIN',
      desc: 'Le classique jeu de cartes contre 1 à 3 IA : 8 changeur de couleur, As (+1) et 2 (+2) cumulables, Valet, 10 et option Joker.',
      highscore: highScores.eightamerican || 0,
      color: '#10b981',
      textColor: '#047857',
      icon: '8️⃣'
    },
    {
      id: 'mines',
      title: 'DÉMINEUR',
      desc: 'Le grand classique de la logique. Localisez toutes les mines de la grille. Adapté avec des touches larges et un mode "Drapeau".',
      highscore: highScores.mines,
      color: '#ef4444',
      textColor: '#991b1b',
      icon: '💣'
    },
    {
      id: 'arrows',
      title: 'ARROW PUZZLE',
      desc: 'Démêlez les flèches ! Touchez une flèche pour la faire voler. Elle ne partira que si sa trajectoire est libre.',
      highscore: highScores.arrows,
      color: '#3b82f6',
      textColor: '#1e3a8a',
      icon: '🎯'
    },
    {
      id: 'hangman',
      title: 'LE PENDU',
      desc: 'Résolvez des charades et énigmes pour deviner le mot caché. Attention aux ballons qui éclatent !',
      highscore: highScores.hangman,
      color: '#8b5cf6',
      textColor: '#4c1d95',
      icon: '🎈'
    },
    {
      id: 'sudoku',
      title: 'SUDOKU',
      desc: 'Remplissez la grille de chiffres uniques. Plusieurs modes de difficulté, dont un plateau de 4 carrés parfait pour les entractes.',
      highscore: highScores.sudoku,
      color: '#8b5cf6',
      textColor: '#4c1d95',
      icon: '🔢'
    },
    {
      id: 'blockfantasy',
      title: 'BLOCK FANTASY',
      desc: 'Placez stratégiquement des blocs de formes variées sur la grille pour compléter des lignes et des colonnes sans vous faire bloquer.',
      highscore: highScores.blockfantasy,
      color: '#39FF14',
      textColor: '#15803d',
      icon: '🧱'
    },
    {
      id: 'impossible13',
      title: 'IMPOSSIBLE 13',
      desc: 'Reliez au moins 3 chiffres identiques pour les fusionner en un chiffre supérieur. Atteignez le 13 !',
      highscore: highScores.impossible13,
      color: '#EAB308',
      textColor: '#ca8a04',
      icon: '1️⃣3️⃣'
    },
    {
      id: 'bubblecool',
      title: 'BUBBLE COOL',
      desc: 'Visez et tirez des bulles colorées pour créer des alignements Match-3. Stimule le suivi visuel et la coordination.',
      highscore: highScores.bubblecool,
      color: '#38BDF8',
      textColor: '#0284C7',
      icon: '🫧'
    },
    {
      id: 'fireflies',
      title: 'JARDIN DES LUCIOLES',
      desc: 'Touchez les lucioles lumineuses au creux de la nuit pour révéler les constellations. Stimule l’attention visuelle gauche en douceur.',
      highscore: highScores.fireflies,
      color: '#38BDF8',
      textColor: '#0284C7',
      icon: '✨'
    },
    {
      id: 'zenflow',
      title: 'FLUX ZEN',
      desc: 'Reliez les gemmes de même couleur par des chemins lumineux sans les croiser. Stimule le franchissement de la ligne médiane.',
      highscore: highScores.zenflow,
      color: '#06B6D4',
      textColor: '#0891B2',
      icon: '🌊'
    },
    {
      id: 'findcharlie',
      title: 'TROUVEZ CHARLIE !',
      desc: 'Repérez Charlie et ses compagnons d’aventure au fil des manches chronométrées. Dépassez le score requis pour triompher !',
      highscore: highScores.findcharlie || highScores.symbolquest || 0,
      color: '#ef4444',
      textColor: '#b91c1c',
      icon: '🕵️‍♂️'
    },
    {
      id: 'wordmaster',
      title: 'L’ATELIER DES MOTS',
      desc: 'Ortho-vocabulaire & syntaxe : orthographe, synonymes, antonymes et reconstitution de phrases en glisser-déposer.',
      highscore: highScores.wordmaster || 0,
      color: '#8b5cf6',
      textColor: '#6d28d9',
      icon: '✍️'
    },
    {
      id: 'morpion',
      title: 'MORPION NÉON',
      desc: 'Alignez 3 symboles identiques contre l’ordinateur ou à deux joueurs. Stimule l’attention visuelle gauche et l’anticipation.',
      highscore: highScores.morpion,
      color: '#00F0FF',
      textColor: '#0284C7',
      icon: '❌⭕'
    },
    {
      id: 'memory',
      title: 'PAIRES MÉMOIRE',
      desc: 'Retrouvez les paires de tuiles zen cachées. Conçu pour stimuler la mémoire de travail et l’exploration visuo-spatiale gauche dans un style clair sobre.',
      highscore: highScores.memory,
      color: '#0284c7',
      textColor: '#0369a1',
      icon: '🎴'
    },
    {
      id: 'carillon',
      title: 'CARILLON CÉLESTE',
      desc: 'Reproduisez les mélodies apaisantes des cloches pentatoniques. Renforce la mémoire visuo-spatiale et auditive avec ancre gauche.',
      highscore: highScores.carillon || 0,
      color: '#0284c7',
      textColor: '#0369a1',
      icon: '🔔'
    },
    {
      id: 'motsflottants',
      title: 'MOTS FLOTTANTS',
      desc: 'Repérez les mots apaisants cachés dans la grille. Stimule le balayage visuel gauche-droite et la lecture rééducative.',
      highscore: highScores.motsflottants || 0,
      color: '#0d9488',
      textColor: '#0f766e',
      icon: '📖'
    },
    {
      id: 'tangram',
      title: 'TANGRAM DES SILHOUETTES',
      desc: 'Assemblez les formes géométriques pour reconstituer des silhouettes élégantes. Rééducation praxique et constructive.',
      highscore: highScores.tangram || 0,
      color: '#c2410c',
      textColor: '#9a3412',
      icon: '🧩'
    },
    {
      id: 'brickbreaker',
      title: 'CASSE-BRIQUES NÉON',
      desc: 'Détruisez les briques rétro avec votre raquette et rebonds dynamiques. Agilité motrice et réflexes visuels.',
      highscore: highScores.brickbreaker || 0,
      color: '#ef4444',
      textColor: '#b91c1c',
      icon: '🧱'
    },
    {
      id: 'flappyneon',
      title: 'FLAPPY NÉON',
      desc: 'Faites planer votre avatar néon entre les obstacles lumineux. Rythme, coordination oculo-manuelle et concentration.',
      highscore: highScores.flappyneon || 0,
      color: '#ec4899',
      textColor: '#be185d',
      icon: '🚀'
    },
    {
      id: 'snakewave',
      title: 'SNAKE SYNTHWAVE',
      desc: 'Guidez le serpent néon pour collecter les orbes lumineux sans toucher les bords. Anticipation spatiale et réflexes.',
      highscore: highScores.snakewave || 0,
      color: '#10b981',
      textColor: '#047857',
      icon: '🐍'
    }
  ];

  const sortedGames = [...games].sort((a, b) => {
    const playsA = stats[a.id]?.plays || 0;
    const playsB = stats[b.id]?.plays || 0;
    if (playsA !== playsB) return playsB - playsA;
    return a.title.localeCompare(b.title);
  });

  return (
    <div style={containerStyle}>
      {/* Mot doux bienveillant d'accueil */}
      <KindWordsBanner />

      {/* Profile Header */}
      <div style={profileHeaderStyle} className="neon-border-subtle">
        <div style={profileInfoStyle}>
          {/* Avatar Selector */}
          <div style={avatarWrapperStyle}>
            <div style={avatarDisplayStyle} className="pulse-glow">{avatar}</div>
            <div style={avatarListStyle}>
              {avatars.map((av) => (
                <button
                  key={av}
                  onClick={() => handleAvatarChange(av)}
                  style={{
                    ...avatarBtnStyle,
                    color: avatar === av ? '#00f0ff' : '#8e8a9f',
                    borderColor: avatar === av ? '#00f0ff' : 'transparent',
                    textShadow: avatar === av ? '0 0 6px #00f0ff' : 'none'
                  }}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          {/* Name Customizer */}
          <div style={nameCustomizerStyle}>
            {isEditingName ? (
              <div style={nameInputGroupStyle}>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  maxLength={15}
                  style={inputStyle}
                />
                <button onClick={handleNameSave} className="retro-btn" style={saveBtnStyle}>
                  OK
                </button>
              </div>
            ) : (
              <div style={nameDisplayGroupStyle}>
                <span style={pilotLabelStyle}>PILOTE :</span>
                <span style={nameStyle}>{profileName}</span>
                <button onClick={() => { setIsEditingName(true); sound.playClick(); }} style={editBtnStyle}>
                  ✏️
                </button>
              </div>
            )}
            <div style={statusStyle}>STATION THERAPEUTIQUE - ACTIF</div>
          </div>
        </div>

        {/* Global Controls */}
        <div style={controlsStyle}>
          <button onClick={toggleMuted} className="retro-btn" style={muteBtnStyle}>
            {muted ? '🔇 AUDIO : SOURDINE' : '🔊 AUDIO : ZEN'}
          </button>
          <button
            onClick={() => {
              if (onOpenIntermissionSettings) {
                sound.playClick();
                onOpenIntermissionSettings();
              }
            }}
            className="retro-btn"
            style={{
              padding: '10px 18px',
              fontSize: '14px',
              borderColor: 'var(--secondary)',
              color: 'var(--secondary)',
              background: 'transparent',
              fontWeight: 'bold'
            }}
          >
            ⚙️ Paramètres Entracte
          </button>
        </div>
      </div>

      {/* Dropdown de statistiques */}
      <div style={statsDropdownWrapperStyle}>
        <button
          onClick={() => { setIsStatsOpen(!isStatsOpen); sound.playClick(); }}
          style={{
            ...statsDropdownHeaderStyle,
            borderColor: isStatsOpen ? 'var(--secondary)' : 'var(--primary)',
            color: isStatsOpen ? 'var(--secondary)' : 'var(--primary)',
          }}
          className="retro-btn"
        >
          <span>📊 {isStatsOpen ? 'Masquer les Statistiques' : 'Afficher les Statistiques'}</span>
          <span style={{ transform: isStatsOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', display: 'inline-block', fontSize: '18px' }}>▼</span>
        </button>

        {isStatsOpen && (
          <div style={statsDropdownContentStyle} className="neon-border-subtle">
            {/* Global Stats Summary */}
            <div style={globalStatsSummaryStyle}>
              <div style={globalStatBoxStyle}>
                <div style={globalStatLabelStyle}>⏱️ TEMPS DE RÉÉDUCATION</div>
                <div style={globalStatValueStyle}>{formatDuration(totalTime)}</div>
              </div>
              <div style={globalStatBoxStyle}>
                <div style={globalStatLabelStyle}>🎮 PARTIES LANCÉES</div>
                <div style={globalStatValueStyle}>{totalPlays}</div>
              </div>
              <div style={globalStatBoxStyle}>
                <div style={globalStatLabelStyle}>🏆 SUCCÈS DÉVERROUILLÉS</div>
                <div style={globalStatValueStyle}>{totalWins} / {games.length}</div>
              </div>
              <div style={globalStatBoxStyle}>
                <div style={globalStatLabelStyle}>📈 TAUX DE RÉUSSITE</div>
                <div style={globalStatValueStyle}>
                  {totalPlays > 0 ? `${Math.round((totalWins / totalPlays) * 100)}%` : '0%'}
                </div>
              </div>
            </div>

            {/* Individual Game Stats List */}
            <div style={gamesStatsTableStyle}>
              {games.map(game => {
                const gameStat = stats[game.id] || { plays: 0, wins: 0, timeSpent: 0, highScore: 0 };
                return (
                  <div key={game.id} style={gameStatRowStyle}>
                    <div style={gameStatNameColStyle}>
                      <span style={{ fontSize: '20px', marginRight: '8px' }}>{game.icon}</span>
                      <span style={{ fontWeight: 'bold', color: game.textColor }}>{game.title}</span>
                    </div>
                    <div style={gameStatDetailsStyle}>
                      <div style={gameStatItemStyle}>
                        Parties : <strong>{gameStat.plays || 0}</strong>
                      </div>
                      <div style={gameStatItemStyle}>
                        Victoires : <strong>{gameStat.wins || 0}</strong>
                      </div>
                      <div style={gameStatItemStyle}>
                        Temps : <strong>{formatDuration(gameStat.timeSpent || 0)}</strong>
                      </div>
                      <div style={gameStatItemStyle}>
                        Record : <strong>{gameStat.highScore || 0}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action buttons */}
            <div style={statsActionButtonsStyle}>
              <button onClick={handleExport} className="retro-btn" style={statsActionBtnStyle}>
                📤 Exporter (.json)
              </button>
              <label className="retro-btn" style={{ ...statsActionBtnStyle, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                📥 Importer (.json)
                <input type="file" accept=".json" onChange={handleImport} style={{ display: 'none' }} />
              </label>
              <button onClick={handleReset} className="retro-btn" style={{ ...statsActionBtnStyle, borderColor: '#ef4444', color: '#ef4444' }}>
                🗑️ Réinitialiser
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Arcade Titles */}
      <div style={sectionTitleStyle}>
        <span style={{ color: '#ff007f' }}>★</span> SÉLECTIONNEZ VOTRE JEU <span style={{ color: '#ff007f' }}>★</span>
      </div>

      {/* Bouton de recommandation intelligent */}
      <div style={recBtnContainerStyle}>
        <button
          onClick={handleRequestRecommendation}
          className="retro-btn"
          style={recommendationBtnStyle}
        >
          🚀 Lancer un jeu conseillé par vos stats.
        </button>
      </div>

      {/* Recommendation modal */}
      {recommendation && (
        <div className="accessibility-modal-backdrop" onClick={() => setRecommendation(null)}>
          <div className="accessibility-modal-content" onClick={(e) => e.stopPropagation()} style={recModalStyle}>
            <div style={recModalHeaderStyle}>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-main)', fontWeight: '800' }}>🤖 CONSEIL DE L'I.A.</h2>
            </div>
            <div style={recModalBodyStyle}>
              <p style={recIntroTextStyle}>
                Pour optimiser votre rééducation cognitive, nous vous suggérons :
              </p>
              <div style={recGameDisplayStyle}>
                <span style={recGameIconStyle}>
                  {games.find(g => g.id === recommendation.gameId)?.icon || '🎮'}
                </span>
                <span style={recGameTitleStyle}>{recommendation.name.toUpperCase()}</span>
              </div>
              <div style={recReasonBoxStyle}>
                <strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>Pourquoi ?</strong>
                <p style={recReasonTextStyle}>{recommendation.reason}</p>
              </div>
            </div>
            <div style={recModalFooterStyle}>
              <button
                onClick={() => {
                  sound.playClick();
                  setRecommendation(null);
                }}
                className="retro-btn"
                style={recCancelBtnStyle}
              >
                Fermer
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  onSelectGame(recommendation.gameId);
                  setRecommendation(null);
                }}
                className="retro-btn"
                style={recConfirmBtnStyle}
              >
                Jouer maintenant 🎮
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Cards Grid */}
      <div style={gridStyle}>
        {sortedGames.map((game) => (
          <div
            key={game.id}
            className="game-card neon-card"
            style={{
              ...cardStyle,
              border: `2px solid ${game.color}`,
              boxShadow: `0 0 8px ${game.color}33`,
            }}
            onClick={() => {
              sound.playClick();
              onSelectGame(game.id);
            }}
          >
            <div style={cardHeaderStyle}>
              <span style={cardIconStyle}>{game.icon}</span>
              <h3 style={{ ...cardTitleStyle, color: game.textColor }}>{game.title}</h3>
            </div>
            <p style={cardDescStyle}>{game.desc}</p>
            <div style={cardFooterStyle}>
              <div style={cardScoreStyle}>
                SUCCÈS: <span style={{ color: game.textColor, fontWeight: 'bold' }}>{game.highscore > 0 ? 'RÉUSSI' : 'À JOUER'}</span>
              </div>
              <button
                className="retro-btn"
                style={{
                  ...playBtnStyle,
                  borderColor: game.color,
                  color: game.textColor,
                  backgroundColor: 'transparent',
                  fontWeight: '800'
                }}
              >
                ENTRER
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* External Links */}
      <div style={sectionTitleStyle}>
        <span style={{ color: '#f59e0b' }}>★</span> LIENS UTILES <span style={{ color: '#f59e0b' }}>★</span>
      </div>
      <div style={linksContainerStyle} className="neon-border-subtle">
        <a href="https://poki.com/fr" target="_blank" rel="noopener noreferrer" style={linkStyle}>Poki Jeux</a>
        <a href="https://itch.io/search?type=games&q=mahjong+zen" target="_blank" rel="noopener noreferrer" style={linkStyle}>Itch.io - Mahjong Zen</a>
        <a href="https://puzzles.twistymaze.com/" target="_blank" rel="noopener noreferrer" style={linkStyle}>TwistyMaze Puzzles</a>
        <a href="https://solitaired.com/mahjong/fish" target="_blank" rel="noopener noreferrer" style={linkStyle}>Solitaired Mahjong Fish</a>
        <a href="https://github.com/vvaldesc/BallSortPuzzle_web" target="_blank" rel="noopener noreferrer" style={linkStyle}>BallSort Puzzle Web (GitHub)</a>
        <a href="https://ffalt.github.io/mah/" target="_blank" rel="noopener noreferrer" style={linkStyle}>Mahjong (FFALT)</a>
      </div>

      {/* Achievements / Badge Room */}
      <div style={sectionTitleStyle}>
        <span style={{ color: '#00f0ff' }}>✦</span> TABLEAU DES ACCOMPLISSEMENTS <span style={{ color: '#00f0ff' }}>✦</span>
      </div>

      <div style={achievementsGridStyle} className="neon-border-subtle">
        {achievementsList.map((ach) => (
          <div
            key={ach.id}
            style={{
              ...achievementCardStyle,
              opacity: ach.unlocked ? 1 : 0.4,
              border: ach.unlocked ? `1px solid ${ach.color}` : '1px dashed rgba(255,255,255,0.1)',
              boxShadow: ach.unlocked ? `0 0 8px ${ach.color}22` : 'none'
            }}
          >
            <div style={{ ...achIconStyle, filter: ach.unlocked ? 'grayscale(0)' : 'grayscale(100%)' }}>
              {ach.icon}
            </div>
            <div style={achInfoStyle}>
              <div style={{ ...achTitleStyle, color: ach.unlocked ? ach.textColor : '#8e8a9f' }}>
                {ach.title}
              </div>
              <div style={achDescStyle}>{ach.desc}</div>
            </div>
            <div style={achStatusStyle}>
              {ach.unlocked ? (
                <span style={{ color: '#00ff7f', textShadow: '0 0 5px #00ff7f' }}>ACCOMPLI</span>
              ) : (
                <span style={{ color: '#ff007f' }}>À FAIRE</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Inline styles
const containerStyle = {
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  gap: '24px',
  padding: '10px 0',
  boxSizing: 'border-box'
};

const profileHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '20px',
  background: '#ffffff',
  borderRadius: '16px',
  border: '1px solid var(--border-color)',
  boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
  flexWrap: 'wrap',
  gap: '16px'
};

const profileInfoStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '16px',
  flexWrap: 'wrap'
};

const avatarWrapperStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px'
};

const avatarDisplayStyle = {
  fontSize: '28px',
  width: '56px',
  height: '56px',
  borderRadius: '50%',
  border: '2px solid var(--primary)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  background: 'rgba(2, 132, 199, 0.05)',
  color: 'var(--primary)'
};

const avatarListStyle = {
  display: 'flex',
  gap: '4px'
};

const avatarBtnStyle = {
  background: 'transparent',
  border: '1px solid transparent',
  borderRadius: '4px',
  fontSize: '14px',
  padding: '2px 4px',
  cursor: 'pointer',
  transition: 'all 0.2s',
  fontWeight: 'bold'
};

const nameCustomizerStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: '4px'
};

const nameDisplayGroupStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px'
};

const pilotLabelStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '14px',
  fontWeight: '700',
  color: 'var(--text-muted)'
};

const nameStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '20px',
  fontWeight: '800',
  color: 'var(--text-main)',
  letterSpacing: '-0.5px'
};

const editBtnStyle = {
  background: 'transparent',
  border: 'none',
  fontSize: '18px',
  cursor: 'pointer',
  padding: '4px'
};

const nameInputGroupStyle = {
  display: 'flex',
  gap: '6px'
};

const inputStyle = {
  background: '#f8fafc',
  border: '2px solid var(--border-color)',
  borderRadius: '8px',
  color: 'var(--text-main)',
  padding: '6px 12px',
  fontFamily: 'var(--font-main)',
  fontSize: '16px',
  fontWeight: '700',
  outline: 'none',
  textTransform: 'uppercase'
};

const saveBtnStyle = {
  padding: '6px 12px',
  fontSize: '14px',
  borderColor: 'var(--primary)',
  minHeight: '36px'
};

const statusStyle = {
  fontSize: '12px',
  fontWeight: '700',
  color: 'var(--secondary)',
  fontFamily: 'var(--font-main)',
  letterSpacing: '0.5px'
};

const controlsStyle = {
  display: 'flex',
  gap: '10px'
};

const muteBtnStyle = {
  padding: '10px 18px',
  fontSize: '14px',
  borderColor: 'var(--primary)',
  color: 'var(--primary)',
  background: 'transparent',
  fontWeight: 'bold'
};

const sectionTitleStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '20px',
  fontWeight: '800',
  color: 'var(--text-main)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  marginTop: '16px'
};

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
  gap: '24px',
  width: '100%'
};

const cardStyle = {
  background: '#ffffff',
  borderRadius: '16px',
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'transform 0.2s',
  position: 'relative',
  overflow: 'hidden',
  boxSizing: 'border-box'
};

const linksContainerStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '15px',
  justifyContent: 'center',
  padding: '20px',
  background: 'rgba(255, 255, 255, 0.05)',
  borderRadius: '12px'
};

const linkStyle = {
  color: '#00f0ff',
  textDecoration: 'none',
  fontWeight: 'bold',
  fontSize: '16px',
  padding: '8px 16px',
  background: 'rgba(0, 240, 255, 0.1)',
  borderRadius: '8px',
  transition: 'background 0.2s, transform 0.2s'
};

const cardHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '14px',
  marginBottom: '12px'
};

const cardIconStyle = {
  fontSize: '32px'
};

const cardTitleStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '20px',
  fontWeight: '800',
  margin: 0,
  letterSpacing: '-0.3px'
};

const cardDescStyle = {
  fontSize: '15px',
  color: 'var(--text-muted)',
  lineHeight: '1.5',
  flexGrow: 1,
  marginBottom: '20px'
};

const cardFooterStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center'
};

const cardScoreStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '14px',
  fontWeight: '700',
  color: 'var(--text-main)'
};

const playBtnStyle = {
  padding: '8px 20px',
  fontSize: '14px',
  fontWeight: '800',
  border: '2px solid',
  borderRadius: '10px',
  cursor: 'pointer',
  transition: 'all 0.2s',
  minHeight: '40px'
};

const achievementsGridStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  background: '#ffffff',
  padding: '20px',
  borderRadius: '16px',
  border: '1px solid var(--border-color)'
};

const achievementCardStyle = {
  display: 'flex',
  alignItems: 'center',
  padding: '12px 18px',
  borderRadius: '12px',
  background: 'var(--bg-app)',
  gap: '16px',
  textAlign: 'left',
  flexWrap: 'wrap'
};

const achIconStyle = {
  fontSize: '32px'
};

const achInfoStyle = {
  flexGrow: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: '2px'
};

const achTitleStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '16px',
  fontWeight: '800'
};

const achDescStyle = {
  fontSize: '14px',
  color: 'var(--text-muted)'
};

const achStatusStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '13px',
  fontWeight: '800'
};

// Statistics & Recommendation Styles
const statsDropdownWrapperStyle = {
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  gap: '10px',
  marginTop: '10px'
};

const statsDropdownHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  width: '100%',
  padding: '12px 20px',
  fontFamily: 'var(--font-main)',
  fontSize: '16px',
  fontWeight: '700',
  background: '#ffffff',
  borderRadius: '12px',
  cursor: 'pointer',
  outline: 'none',
  transition: 'all 0.2s ease-in-out',
  minHeight: '48px',
  border: '2px solid'
};

const statsDropdownContentStyle = {
  background: '#ffffff',
  padding: '24px',
  borderRadius: '16px',
  border: '1px solid var(--border-color)',
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.05)',
  display: 'flex',
  flexDirection: 'column',
  gap: '24px'
};

const globalStatsSummaryStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))',
  gap: '16px'
};

const globalStatBoxStyle = {
  background: 'var(--bg-app)',
  padding: '16px',
  borderRadius: '12px',
  border: '1px solid var(--border-color)',
  textAlign: 'center'
};

const globalStatLabelStyle = {
  fontSize: '11px',
  fontWeight: '700',
  color: 'var(--text-muted)',
  marginBottom: '6px',
  letterSpacing: '0.5px'
};

const globalStatValueStyle = {
  fontSize: '20px',
  fontWeight: '800',
  color: 'var(--text-main)'
};

const gamesStatsTableStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px'
};

const gameStatRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '12px 16px',
  borderRadius: '8px',
  background: 'rgba(241, 245, 249, 0.5)',
  border: '1px solid var(--border-color)',
  flexWrap: 'wrap',
  gap: '12px'
};

const gameStatNameColStyle = {
  display: 'flex',
  alignItems: 'center',
  minWidth: '150px'
};

const gameStatDetailsStyle = {
  display: 'flex',
  gap: '16px',
  flexWrap: 'wrap'
};

const gameStatItemStyle = {
  fontSize: '13px',
  color: 'var(--text-muted)'
};

const statsActionButtonsStyle = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '12px',
  flexWrap: 'wrap'
};

const statsActionBtnStyle = {
  padding: '8px 16px',
  fontSize: '14px',
  minHeight: '40px'
};

// Recommender styles
const recBtnContainerStyle = {
  display: 'flex',
  justifyContent: 'center',
  margin: '10px 0 20px 0'
};

const recommendationBtnStyle = {
  background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
  color: '#ffffff',
  borderColor: 'transparent',
  fontSize: '16px',
  padding: '12px 24px',
  borderRadius: '12px',
  fontWeight: '800',
  boxShadow: '0 4px 15px rgba(2, 132, 199, 0.3)',
  cursor: 'pointer'
};

const recModalStyle = {
  maxWidth: '500px',
  padding: '24px',
  textAlign: 'center'
};

const recModalHeaderStyle = {
  borderBottom: '2px solid var(--bg-app)',
  paddingBottom: '12px',
  marginBottom: '16px',
  color: 'var(--primary)'
};

const recModalBodyStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '16px',
  marginBottom: '24px'
};

const recIntroTextStyle = {
  fontSize: '15px',
  color: 'var(--text-muted)',
  margin: 0
};

const recGameDisplayStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
  padding: '16px',
  background: 'rgba(2, 132, 199, 0.05)',
  borderRadius: '16px',
  border: '2px dashed var(--primary)',
  width: '80%'
};

const recGameIconStyle = {
  fontSize: '48px'
};

const recGameTitleStyle = {
  fontFamily: 'var(--font-main)',
  fontSize: '22px',
  fontWeight: '800',
  color: 'var(--primary)'
};

const recReasonBoxStyle = {
  background: 'var(--bg-app)',
  padding: '12px 16px',
  borderRadius: '12px',
  border: '1px solid var(--border-color)',
  width: '100%',
  textAlign: 'left'
};

const recReasonTextStyle = {
  fontSize: '14px',
  color: 'var(--text-main)',
  margin: '6px 0 0 0',
  lineHeight: '1.4'
};

const recModalFooterStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: '12px',
  width: '100%'
};

const recCancelBtnStyle = {
  flex: 1,
  borderColor: 'var(--border-color)',
  color: 'var(--text-muted)',
  background: '#ffffff'
};

const recConfirmBtnStyle = {
  flex: 2,
  background: 'var(--primary)',
  color: '#ffffff',
  borderColor: 'var(--primary)'
};
