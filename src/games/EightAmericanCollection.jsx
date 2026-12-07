import Boutique from '../components/Boutique';
import { GAME_THEME_DETAILS } from '../utils/themeManager';
import { CARD_COUNT_OPTIONS, DIFFICULTY_INFO } from './eightamerican/engine';

const difficultyItems = Object.values(DIFFICULTY_INFO).map((d) => ({
  id: d.id,
  name: d.name,
  icon: d.icon,
  description: d.description
}));

const CARD_COUNT_DESCRIPTIONS = {
  4: 'Partie express (défaut Facile)',
  6: 'Partie courte et dynamique',
  8: 'Main traditionnelle (défaut Classique)',
  10: 'Partie prolongée',
  12: 'Défi tactique (défaut Stratège)'
};

const cardCountItems = CARD_COUNT_OPTIONS.map((count) => ({
  id: count,
  name: `${count} cartes`,
  icon: '🎴',
  description: CARD_COUNT_DESCRIPTIONS[count] || `${count} cartes distribuées par joueur`
}));

const playersItems = [
  { id: 2, name: 'Duel (2 joueurs)', icon: '⚔️', description: 'Face-à-face rapide contre 1 IA' },
  { id: 3, name: 'Table de 3', icon: '🎲', description: 'Vous contre 2 adversaires IA' },
  { id: 4, name: 'Table de 4', icon: '👑', description: 'Grande table conviviale contre 3 IA' }
];

const rulesItems = [
  { id: 'off', name: 'Sans Joker (52 cartes)', icon: '🃏', description: 'Jeu classique à 52 cartes' },
  { id: 'on', name: 'Avec Joker (53 cartes)', icon: '✨', description: 'Pare un As (+1) ou un 2 (+2), sinon agit comme un 8' }
];

const formatItems = [
  { id: 'single', name: 'Manche unique', icon: '⚡', description: 'Victoire dès que vous videz votre main' },
  { id: 'match100', name: 'Match 100 points', icon: '🏆', description: 'Cumulez les points sur plusieurs manches jusqu’à 100' }
];

const themeItems = (GAME_THEME_DETAILS.eightamerican || []).map((t) => ({
  id: t.id,
  name: t.name,
  icon: t.icon,
  description: t.desc
}));

const categories = [
  {
    id: 'difficulty',
    name: 'Difficulté',
    icon: '⚡',
    items: difficultyItems
  },
  {
    id: 'cardsPerPlayer',
    name: 'Cartes de départ',
    icon: '🎴',
    items: cardCountItems
  },
  {
    id: 'playerCount',
    name: 'Joueurs',
    icon: '👥',
    items: playersItems
  },
  {
    id: 'jokerMode',
    name: 'Option Joker',
    icon: '✨',
    items: rulesItems
  },
  {
    id: 'matchFormat',
    name: 'Format',
    icon: '🏆',
    items: formatItems
  },
  {
    id: 'theme',
    name: 'Thème Visuel',
    icon: '🎨',
    items: themeItems
  }
];

export default function EightAmericanCollection({ onClose, currentSelections, onSelect }) {
  const normalizedSelections = {
    ...currentSelections,
    jokerMode: currentSelections.jokerEnabled ? 'on' : 'off'
  };

  return (
    <Boutique
      title="BOUTIQUE 8 AMÉRICAIN"
      icon="8️⃣"
      categories={categories}
      currentSelections={normalizedSelections}
      onSelect={(category, id) => {
        if (category === 'jokerMode') {
          onSelect('jokerEnabled', id === 'on');
        } else {
          onSelect(category, id);
        }
      }}
      onClose={onClose}
    />
  );
}
