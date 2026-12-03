// Wasnt bothered to migrate old saves

import { Game, type GameData } from "./engine.ts";
import { parseMap, type GameMap } from "./map.ts";
import { ROOM_IDS, isRoomId } from "./rooms.ts";
import { isRecord } from "./util.ts";

const SAVE_VERSION = 3;

interface SaveFile {
    version: number;
    state: GameData;
}

export function serializeGame(game: Game): string {
    const file: SaveFile = { version: SAVE_VERSION, state: game.snapshot() };
    return JSON.stringify(file, null, 2);
}

function readBool(source: Record<string, unknown>, field: string): boolean {
    const value = source[field];
    if (typeof value !== "boolean") throw new Error("pole " + field + " musi mieć wartość true albo false.");
    return value;
}

function readGameData(s: Record<string, unknown>): GameData {
    if (!isRoomId(s.roomId)) throw new Error("roomId musi być jednym z: " + ROOM_IDS.join(", ") + ".");
    if (typeof s.energy !== "number") throw new Error("energy musi być liczbą.");

    const items = s.items;
    if (!isRecord(items)) throw new Error("items musi być obiektem.");
    const bucket = items.bucket;
    if (!isRecord(bucket)) throw new Error("niepoprawny stan wiadra.");

    let map: GameMap | null = null;
    if (isRecord(s.map)) map = parseMap(s.map.grid, s.map.transitions);
    if (!map) throw new Error("niepoprawna mapa lub przejścia.");

    return {
        roomId: s.roomId,
        items: {
            key: readBool(items, "key"),
            bucket: { has: readBool(bucket, "has"), filled: readBool(bucket, "filled") },
            keycard: readBool(items, "keycard"),
            fuse: readBool(items, "fuse"),
            tankKey: readBool(items, "tankKey")
        },
        power: readBool(s, "power"),
        generatorFire: readBool(s, "generatorFire"),
        energy: s.energy,
        finished: readBool(s, "finished"),
        won: readBool(s, "won"),
        officeOpen: readBool(s, "officeOpen"),
        tankPresent: readBool(s, "tankPresent"),
        tankKeyPresent: readBool(s, "tankKeyPresent"),
        map: map
    };
}

export function parseSave(text: string): Game {
    let file;
    try {
        file = JSON.parse(text);
    } catch {
        throw new Error("plik nie jest poprawnym JSON-em.");
    }
    if (!isRecord(file)) throw new Error("zapis musi być obiektem.");
    if (file.version !== SAVE_VERSION || !isRecord(file.state)) throw new Error("nieobsługiwana wersja zapisu.");

    return Game.restore(readGameData(file.state));
}
