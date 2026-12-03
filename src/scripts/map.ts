import { ROOM_IDS, isDirection, isRoomId, type Direction, type RoomId } from "./rooms.ts";
import { isRecord, randomItem, shuffle } from "./util.ts";

const SIZE = 3; // map size (3x3)
const CENTER = 1;
const EXTRA_DOOR_CHANCE = 0.15; // chance for more entrances to a room
const MAX_ATTEMPTS = 1000;

export type Cell = RoomId | null;
export type Exits = Partial<Record<Direction, RoomId>>;
export type Transitions = Record<RoomId, Exits>;

export interface GameMap {
    grid: Array<Array<Cell>>;
    transitions: Transitions;
}

interface Edge {
    a: RoomId;
    b: RoomId;
    direction: "down" | "right";
}

// Claude said it's better than hard coding it
const OPPOSITE: Record<Direction, Direction> = {
    up: "down",
    down: "up",
    left: "right",
    right: "left"
};

const OFFSET: Record<Direction, [number, number]> = {
    up: [-1, 0],
    down: [1, 0],
    left: [0, -1],
    right: [0, 1]
};

// Gets room at a cell
function cellAt(grid: Array<Array<Cell>>, row: number, col: number): Cell {
    if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return null;
    return grid[row]![col] ?? null;
}

function emptyTransitions(): Transitions {
    const transitions = {} as Transitions;
    for (const id of ROOM_IDS) transitions[id] = {};
    return transitions;
}


// The map generation, this time divided into more than 1 function

function placeRooms(): Array<Array<Cell>> {
    const cells: Array<number> = [];
    for (let i = 0; i < SIZE * SIZE; i++) cells.push(i);
    const shuffled = shuffle(cells);

    const grid: Array<Array<Cell>> = [];
    for (let row = 0; row < SIZE; row++) grid.push([null, null, null]);

    for (let i = 0; i < ROOM_IDS.length; i++) {
        const cell = shuffled[i]!;
        grid[Math.floor(cell / SIZE)]![cell % SIZE] = ROOM_IDS[i]!;
    }
    return grid;
}

function placeDoors(edges: Array<Edge>): Array<Edge> | null {
    const required: Array<Edge> = [];
    const visited = new Set<RoomId>(["START"]);

    while (visited.size < ROOM_IDS.length) {
        // The office comes last
        const officeTurn = visited.size === ROOM_IDS.length - 1;
        const candidates = edges.filter(e => {
            if (visited.has(e.a) === visited.has(e.b)) return false;
            if (officeTurn) return true;
            return e.a !== "OFFICE" && e.b !== "OFFICE";
        });
        if (candidates.length === 0) return null;

        const edge = randomItem(candidates);
        required.push(edge);
        visited.add(edge.a);
        visited.add(edge.b);
    }

    return edges.filter(e => required.includes(e) || Math.random() < EXTRA_DOOR_CHANCE);
}

function findEdges(grid: Array<Array<Cell>>): Array<Edge> {
    const edges: Array<Edge> = [];
    for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
            const a = cellAt(grid, row, col);
            if (!a) continue;

            const right = cellAt(grid, row, col + 1);
            const below = cellAt(grid, row + 1, col);
            if (right) edges.push({ a: a, b: right, direction: "right" });
            if (below) edges.push({ a: a, b: below, direction: "down" });
        }
    }
    return edges;
}

export function generateMap(): GameMap {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const grid = placeRooms();
        if (cellAt(grid, CENTER, CENTER) === "OFFICE") continue;

        const doors = placeDoors(findEdges(grid));
        if (!doors) continue;

        const transitions = emptyTransitions();
        for (const door of doors) {
            transitions[door.a][door.direction] = door.b;
            transitions[door.b][OPPOSITE[door.direction]] = door.a;
        }
        if (!hasJunction(transitions)) continue;
        return { grid: grid, transitions: transitions };
    }
    throw new Error("Could not generate a map");
}

// Checks if room has 3+ doors
function hasJunction(transitions: Transitions): boolean {
    for (const id of ROOM_IDS) {
        if (Object.keys(transitions[id]).length >= 3) return true;
    }
    return false;
}

// Counts reachable rooms
function reachableCount(transitions: Transitions, skip?: RoomId): number {
    const visited = new Set<RoomId>(["START"]);
    const stack: Array<RoomId> = ["START"];
    while (stack.length > 0) {
        const id = stack.pop()!;
        for (const target of Object.values(transitions[id])) {
            if (!target || target === skip || visited.has(target)) continue;
            visited.add(target);
            stack.push(target);
        }
    }
    return visited.size;
}

// Validator for saves
export function parseMap(gridInput: unknown, transitionsInput: unknown): GameMap | null {
    if (!Array.isArray(gridInput) || gridInput.length !== SIZE) return null;
    if (!isRecord(transitionsInput)) return null;

    const grid: Array<Array<Cell>> = [];
    const seen = new Set<RoomId>();
    for (const rowInput of gridInput) {
        if (!Array.isArray(rowInput) || rowInput.length !== SIZE) return null;
        const row: Array<Cell> = [];
        for (const cell of rowInput) {
            if (cell === null) {
                row.push(null);
                continue;
            }
            if (!isRoomId(cell) || seen.has(cell)) return null;
            seen.add(cell);
            row.push(cell);
        }
        grid.push(row);
    }
    if (seen.size !== ROOM_IDS.length) return null;
    if (cellAt(grid, CENTER, CENTER) === "OFFICE") return null;

    const transitions = emptyTransitions();
    for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
            const id = cellAt(grid, row, col);
            if (!id) continue;
            const exits = transitionsInput[id];
            if (!isRecord(exits)) return null;
            for (const direction in exits) {
                const target = exits[direction];
                if (!isDirection(direction) || !isRoomId(target)) return null;
                const offset = OFFSET[direction];
                if (cellAt(grid, row + offset[0], col + offset[1]) !== target) return null;
                transitions[id][direction] = target;
            }
        }
    }

    // Doors have to go both ways
    for (const id of ROOM_IDS) {
        for (const direction of Object.keys(transitions[id]) as Array<Direction>) {
            const target = transitions[id][direction]!;
            if (transitions[target][OPPOSITE[direction]] !== id) return null;
        }
    }

    if (reachableCount(transitions) !== ROOM_IDS.length) return null;
    if (reachableCount(transitions, "OFFICE") !== ROOM_IDS.length - 1) return null;

    return { grid: grid, transitions: transitions };
}
