
import Boutique from '../components/Boutique';

const categories = [
  {
    id: 'difficulty',
    name: 'Niveau',
    icon: '💣',
    items: [
      { id: 'facile', name: 'Facile (6x6, 5 Mines)', icon: '🟢' },
      { id: 'moyen', name: 'Moyen (9x9, 10 Mines)', icon: '🟡' },
      { id: 'difficile', name: 'Difficile (12x12, 24 Mines)', icon: '🟠' },
      { id: 'tres_difficile', name: 'Très Difficile (15x15, 40 Mines)', icon: '🔴' }
    ]
  },
  {
    id: 'theme',
    name: 'Thème Visuel',
    icon: '🎨',
    items: [
      { id: 'classic', name: 'Classique Windows', icon: '💻' },
      { id: 'dark', name: 'Opération Nocturne', icon: '🌑' },
      { id: 'slate', name: 'Ardoise Mate', icon: '🪨' },
      { id: 'retro_green', name: 'Terminal Vert', icon: '📟' },
      { id: 'glassmorphism', name: 'Verre Dépoli', icon: '🧊' }
    ]
  }
];

export default function MinesweeperCollection({ onClose, currentSelections, onSelect }) {
  return (
    <Boutique
      title="BOUTIQUE DÉMINEUR"
      icon="💣"
      categories={categories}
      currentSelections={currentSelections}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}
