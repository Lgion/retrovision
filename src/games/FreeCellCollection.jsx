import Boutique from '../components/Boutique';
import { GAME_THEME_DETAILS } from '../utils/themeManager';
import { FREECELL_MODE_LIST } from './freecell/engine';

const modeItems = FREECELL_MODE_LIST.map((mode) => ({
  id: mode.id,
  name: mode.fullName,
  icon: mode.icon,
  description: `${mode.badge} — ${mode.description}`
}));

const themeItems = (GAME_THEME_DETAILS.freecell || []).map((t) => ({
  id: t.id,
  name: t.name,
  icon: t.icon,
  description: t.desc
}));

const categories = [
  {
    id: 'difficulty',
    name: 'Mode (4 Cases Libres)',
    icon: '⚡',
    items: modeItems
  },
  {
    id: 'theme',
    name: 'Thème Visuel',
    icon: '🎨',
    items: themeItems
  }
];

export default function FreeCellCollection({ onClose, currentSelections, onSelect }) {
  return (
    <Boutique
      title="BOUTIQUE FREECELL"
      icon="🃏"
      categories={categories}
      currentSelections={currentSelections}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}
