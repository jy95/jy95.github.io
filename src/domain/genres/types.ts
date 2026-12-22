export enum GENRES {
    Action = 1,
    Adventure = 2,
    Arcade = 3,
    "Board Games" = 4,
    Card = 5,
    Casual = 6,
    Educational = 7,
    Family = 8,
    Fighting = 9,
    Indie = 10,
    MMORPG = 11,
    Platformer = 12,
    Puzzle = 13,
    RPG = 14,
    Racing = 15,
    Shooter = 16,
    Simulation = 17,
    Sports = 18,
    Strategy = 19,
    Misc = 20,
}

export type GameGenre = keyof typeof GENRES;