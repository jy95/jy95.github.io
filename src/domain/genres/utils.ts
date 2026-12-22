import { GENRES } from "./types";

import type { GameGenre } from "./types";

export function genreToInt(genre: GameGenre) {
  return GENRES[`${genre}`];
}

export function intToGenre(genre: number) : GameGenre {
  return GENRES[genre] as GameGenre;
}