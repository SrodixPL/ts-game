// String ID list
export const ROOM_IDS = [
    "START",
    "GENERATORS",
    "STORAGE",
    "OFFICE",
    "BATHROOM",
    "CANTEEN",
    "TANK_ROOM"
] as const;

export type RoomId = typeof ROOM_IDS[number];

// Lookup table for rooms
export const ROOM_NAMES: Record<RoomId, string> = {
    START: "Start",
    GENERATORS: "Generatory",
    STORAGE: "Kantorek",
    OFFICE: "Biuro",
    BATHROOM: "Łazienka",
    CANTEEN: "Stołówka",
    TANK_ROOM: "Pusty pokój"
};

// Verification, mainly for imports
export function isRoomId(value: unknown): value is RoomId {
    return ROOM_IDS.includes(value as RoomId);
}

// Lookup table for specified directions
export const Direction = {
    up: "up",
    down: "down",
    left: "left",
    right: "right"
} as const;

export type Direction = "up" | "down" | "left" | "right";

export const DIRECTIONS: Array<Direction> = ["up", "down", "left", "right"];

// Verification, mainly for imports
export function isDirection(value: unknown): value is Direction {
    return DIRECTIONS.includes(value as Direction);
}
