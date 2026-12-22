import { GENRES, REVERSED_GENRES } from "./types";
import type { GameGenre, GenreId } from "./types";

export function genreToInt(genre: GameGenre) {
  return GENRES.get(genre);
}

export function intToGenre(id: GenreId) {
  return REVERSED_GENRES.get(id);
}
