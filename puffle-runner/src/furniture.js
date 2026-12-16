/**
 * Furniture for the Puffle home. Each piece is bought with coins, then placed
 * by you in one of the room's spots. The 3D pieces are drawn in home3d.js.
 */
export const FURNITURE = [
  { id: 'armchair', name: 'Cosy armchair', price: 120, blurb: 'A soft pink chair for reading.' },
  { id: 'bookcase', name: 'Tall bookcase', price: 150, blurb: 'Shelves full of storybooks.' },
  { id: 'bed', name: 'Flower bed', price: 220, blurb: 'A bed with a pink blanket and pillows.' },
  { id: 'tea_table', name: 'Tea table', price: 90, blurb: 'A round table with tea cups.' },
  { id: 'plant', name: 'Potted fern', price: 40, blurb: 'A green plant in a clay pot.' },
  { id: 'lantern', name: 'Paper lantern', price: 50, blurb: 'A warm glowing lantern on a stand.' },
  { id: 'rug', name: 'Star rug', price: 60, blurb: 'A round rug with a flower border.' },
];

/** The spots in the room where a piece of furniture can be placed. */
export const FURNITURE_SLOTS = [
  { x: -2.2, z: -1.2, label: 'Back left' },
  { x: 2.2, z: -0.9, label: 'Back right' },
  { x: -2.3, z: 1.7, label: 'Front left' },
  { x: 2.3, z: 1.7, label: 'Front right' },
  { x: 0.0, z: -1.3, label: 'Centre back' },
  { x: -1.1, z: 1.9, label: 'Front centre' },
];

export const furnitureById = (id) => FURNITURE.find((f) => f.id === id) || null;
