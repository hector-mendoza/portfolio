/** Layout shared by public/pets/*.svg, components/home/pets.js, and scripts/draw-pets.mjs. */

export const PET_DIRECTIONS = 9;
export const PET_FACES = ["happy", "surprised", "sad", "asleep"];
export const PET_CELL = 340;
/** Two rows of look directions, then one row of faces. */
export const PET_SHEET_ROWS = 2 + 1;

export const PET_SHEET_WIDTH = PET_DIRECTIONS * PET_CELL;
export const PET_SHEET_HEIGHT = PET_SHEET_ROWS * PET_CELL;