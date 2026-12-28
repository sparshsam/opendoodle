export interface PaletteColor {
  name: string;
  hex: string;
}

export interface Palette {
  id: string;
  name: string;
  description: string;
  colors: PaletteColor[];
}

function c(name: string, hex: string): PaletteColor {
  return { name, hex };
}

/** Thoughtfully curated pigment palettes for the OpenDoodle colour tray. */
export const PALETTES: Palette[] = [
  {
    id: 'graphite-ink',
    name: 'Graphite & Ink',
    description: 'Pencils, technical pens and bottled ink',
    colors: [
      c('Graphite 6B', '#262626'),
      c('Graphite 2B', '#3b3b3b'),
      c('Graphite HB', '#5a5a5a'),
      c('Silverpoint', '#8a8a8a'),
      c('Ballpoint Blue', '#1d3a8a'),
      c('Midnight Ink', '#0f2557'),
      c('Sepia Ink', '#5a3a22'),
      c('Burgundy Ink', '#6e1f2d'),
      c('Violet Ink', '#4f2d7a'),
      c('Forest Ink', '#1e4d3a'),
      c('Teal Ink', '#175a5c'),
      c('Pure Black', '#0d0d0d'),
      c('Paper White', '#ffffff'),
    ],
  },
  {
    id: 'colored-pencil',
    name: 'Colored Pencil',
    description: 'A full tin of waxy coloured pencils',
    colors: [
      c('Crimson', '#c0392b'),
      c('Vermilion', '#e64a2e'),
      c('Tangerine', '#f08a24'),
      c('Marigold', '#f2b632'),
      c('Lemon', '#f6e03c'),
      c('Lime', '#a8cf38'),
      c('Leaf Green', '#5aa845'),
      c('Forest Green', '#2e7d4f'),
      c('Teal', '#1f9384'),
      c('Sky Blue', '#4aa8e0'),
      c('Cobalt', '#2f63b8'),
      c('Indigo', '#2c3a7a'),
      c('Violet', '#7446b5'),
      c('Lilac', '#a98ad9'),
      c('Rose', '#e07a9a'),
      c('Pink', '#e85fa0'),
      c('Sienna', '#9c5a3c'),
      c('Umber', '#6b4a32'),
      c('Slate', '#5c6770'),
      c('Charcoal', '#2b2b2b'),
      c('Cream', '#f4ead2'),
      c('White', '#ffffff'),
    ],
  },
  {
    id: 'pastel',
    name: 'Pastel Studio',
    description: 'Soft, chalky hues for dreamy blends',
    colors: [
      c('Blush', '#f2b8b5'),
      c('Peach', '#f6c9a8'),
      c('Apricot', '#f5b26b'),
      c('Butter', '#f6e7a1'),
      c('Mint', '#b9e3c6'),
      c('Sage', '#a9c5a0'),
      c('Seafoam', '#8fcfc4'),
      c('Powder Blue', '#a8cbe8'),
      c('Periwinkle', '#9fa8e0'),
      c('Lavender', '#c3a6e0'),
      c('Mauve', '#b98bb5'),
      c('Dusty Rose', '#c97b8a'),
      c('Terracotta', '#c8735a'),
      c('Sand', '#d8c3a5'),
      c('Graphite', '#5a5a5a'),
      c('Ivory', '#fbf6e8'),
    ],
  },
  {
    id: 'watercolor',
    name: 'Watercolor Pigments',
    description: 'Classic artist pigments for glazing washes',
    colors: [
      c('Ultramarine', '#2b4c9b'),
      c('Cobalt Blue', '#2f6db5'),
      c('Cerulean', '#3d8fb8'),
      c('Phthalo Blue', '#0d4f6c'),
      c('Viridian', '#2e7d6b'),
      c('Sap Green', '#4d7c3a'),
      c('Olive Green', '#6b7a35'),
      c('Cadmium Yellow', '#f2c230'),
      c('Yellow Ochre', '#c69a3e'),
      c('Cadmium Red', '#c8372d'),
      c('Alizarin Crimson', '#9b1d33'),
      c('Rose Madder', '#c85a7a'),
      c('Quinacridone Magenta', '#b03060'),
      c('Burnt Sienna', '#9c4a2f'),
      c('Raw Umber', '#5e4a33'),
      c('Payne’s Grey', '#3e4a5c'),
      c('Indigo', '#2d3a66'),
      c('Lamp Black', '#1c1c1c'),
      c('Titanium White', '#f7f4ec'),
    ],
  },
  {
    id: 'acrylic',
    name: 'Gouache & Acrylic',
    description: 'Saturated, opaque colours with body',
    colors: [
      c('Titanium White', '#fafafa'),
      c('Cool Grey', '#b8c0c8'),
      c('Ivory Black', '#161616'),
      c('Primary Yellow', '#f7d21e'),
      c('Cadmium Orange', '#f07c1f'),
      c('Naphthol Red', '#d6342c'),
      c('Quinacridone Crimson', '#a51e44'),
      c('Dioxazine Violet', '#5b358f'),
      c('Ultramarine Blue', '#2847a8'),
      c('Phthalo Blue', '#0f5c8c'),
      c('Turquoise', '#2aa9a6'),
      c('Emerald Green', '#1f8a54'),
      c('Sap Green', '#5c8a2e'),
      c('Naples Yellow', '#f3dfa0'),
      c('Yellow Ochre', '#c99a44'),
      c('Burnt Sienna', '#a04d2a'),
      c('Burnt Umber', '#5a3a24'),
    ],
  },
  {
    id: 'oil',
    name: 'Oil Classics',
    description: 'Traditional oil palette for rich impasto',
    colors: [
      c('Titanium White', '#f8f6ee'),
      c('Cremnitz White', '#f2eee0'),
      c('Cadmium Yellow', '#f5c518'),
      c('Yellow Ochre', '#c9953c'),
      c('Cadmium Red', '#c93326'),
      c('Alizarin Crimson', '#8e1a2f'),
      c('Burnt Sienna', '#96452a'),
      c('Raw Umber', '#5c4a30'),
      c('Viridian', '#1e7a62'),
      c('Phthalo Green', '#0f5a4a'),
      c('Ultramarine Blue', '#26439b'),
      c('Cobalt Blue', '#2a6bb0'),
      c('Ivory Black', '#1a1917'),
    ],
  },
  {
    id: 'marker',
    name: 'Marker Set',
    description: 'Vivid alcohol markers that layer and blend',
    colors: [
      c('Coral Red', '#e8433f'),
      c('Hot Pink', '#e8478f'),
      c('Magenta', '#b43aa8'),
      c('Violet', '#6d44c4'),
      c('Royal Blue', '#2f5fd0'),
      c('Sky', '#3ea6e8'),
      c('Turquoise', '#2bbbc4'),
      c('Mint Green', '#4fc58a'),
      c('Grass Green', '#4caf50'),
      c('Olive', '#8a9a3a'),
      c('Mustard', '#e0a526'),
      c('Warm Grey', '#7d7a75'),
      c('Cool Grey', '#5f6b78'),
      c('Black', '#1b1b1b'),
    ],
  },
  {
    id: 'highlighter',
    name: 'Highlighter Fluorescent',
    description: 'Glowing neon inks for bright marks',
    colors: [
      c('Classic Yellow', '#f5e642'),
      c('Neon Green', '#7ef07a'),
      c('Bubblegum', '#ff6fd8'),
      c('Electric Blue', '#6fc8ff'),
      c('Tangerine', '#ffa64d'),
      c('Lilac Glow', '#b78cff'),
    ],
  },
  {
    id: 'earth',
    name: 'Earth & Kraft',
    description: 'Natural tones for tactile, grounded work',
    colors: [
      c('Kraft', '#c9a876'),
      c('Sand', '#e0c9a0'),
      c('Oat', '#efe2c8'),
      c('Clay', '#b96b4b'),
      c('Terracotta', '#c2553a'),
      c('Rust', '#8e3b24'),
      c('Moss', '#5e6b3a'),
      c('Pine', '#2f4a3a'),
      c('River Stone', '#6c7673'),
      c('Ink Brown', '#3a2a20'),
    ],
  },
];

export const DEFAULT_PALETTE_ID = 'graphite-ink';

export function getPalette(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

/** Preferred palette when an instrument is first picked. */
export function paletteForInstrument(instrumentId: string): string {
  switch (instrumentId) {
    case 'watercolor':
      return 'watercolor';
    case 'acrylic':
      return 'acrylic';
    case 'oil':
      return 'oil';
    case 'marker':
      return 'marker';
    case 'highlighter':
      return 'highlighter';
    case 'crayon':
    case 'colored-pencil':
    case 'pastel':
      return 'colored-pencil';
    default:
      return DEFAULT_PALETTE_ID;
  }
}
