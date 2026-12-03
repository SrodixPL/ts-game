// Basically the whole game record. <3 Opus for help with encapsulation

import { generateMap, type Exits, type GameMap } from "./map.ts";
import { ROOM_NAMES, type Direction, type RoomId } from "./rooms.ts";
import { randomInt, randomItem } from "./util.ts";

export const MAX_ENERGY = 20;
const TANK_CHANCE = 0.1;
const TANK_KEY_CHANCE = 0.15;
const GAME_OVER_MESSAGE = "Gra zakończona. Zacznij od nowa w menu.";

export interface Items {
    key: boolean;
    bucket: { has: boolean; filled: boolean };
    keycard: boolean;
    fuse: boolean;
    tankKey: boolean;
}

// Defines game (Prev. GameState)
export interface GameData {
    roomId: RoomId;
    items: Items;
    power: boolean;
    generatorFire: boolean;
    energy: number;
    officeOpen: boolean;
    tankPresent: boolean;
    tankKeyPresent: boolean;
    finished: boolean;
    won: boolean;
    map: GameMap;
}

export type ActionName =
    | "pickUpKey" | "pickUpBucket" | "pickUpFuse" | "pickUpTankKey" | "pickUpKeycard"
    | "openOffice" | "extinguishFire" | "startGenerator" | "fillBucket" | "eat" | "escape";

// Infor for action buttons
export interface ActionView {
    name: ActionName;
    label: string;
    cost: string;
    available: boolean;
    hint?: string;
}

interface Action {
    name: ActionName;
    label: string;
    // Cost shown on the button. Empty is free
    cost?: string;
    loot?: string;
    isVisible?: (data: GameData) => boolean;
    isAvailable: (data: GameData) => boolean;
    hint?: (data: GameData) => string;
    run: (data: GameData) => string;
}

interface FoodItem {
    name: string;
    minEnergy: number;
    maxEnergy: number;
}

const FOOD: Array<FoodItem> = [
    { name: "Energetyk", minEnergy: -1, maxEnergy: 4 },
    { name: "Ser Pleśniowy", minEnergy: -2, maxEnergy: 1 },
    { name: "Stara Kajzerka", minEnergy: 0, maxEnergy: 1 }
];

function exitsOf(data: GameData): Exits {
    return data.map.transitions[data.roomId];
}

function nextToOffice(data: GameData): boolean {
    return Object.values(exitsOf(data)).includes("OFFICE");
}

function endGame(data: GameData, won: boolean) {
    data.finished = true;
    data.won = won;
}

function changeEnergy(data: GameData, amount: number) {
    data.energy += amount;
    if (data.energy > MAX_ENERGY) data.energy = MAX_ENERGY;
    if (data.energy < 0) data.energy = 0;
    if (data.energy === 0 && !data.finished) endGame(data, false);
}

const ACTIONS: Array<Action> = [
    {
        name: "pickUpKey",
        label: "Podnieś klucz",
        loot: "klucz",
        isAvailable: data => data.roomId === "STORAGE" && !data.items.key,
        run: data => {
            data.items.key = true;
            return "Podnosisz klucz.";
        }
    },
    {
        name: "pickUpBucket",
        label: "Podnieś wiadro",
        loot: "wiadro",
        isAvailable: data => data.roomId === "STORAGE" && !data.items.bucket.has,
        run: data => {
            data.items.bucket.has = true;
            return "Podnosisz wiadro.";
        }
    },
    {
        name: "pickUpFuse",
        label: "Podnieś bezpiecznik",
        loot: "bezpiecznik",
        isAvailable: data => data.roomId === "STORAGE" && !data.items.fuse && !data.power,
        run: data => {
            data.items.fuse = true;
            return "Podnosisz bezpiecznik.";
        }
    },
    {
        name: "pickUpTankKey",
        label: "Podnieś kluczyki do czołgu",
        loot: "kluczyki do czołgu",
        isAvailable: data => data.roomId === "STORAGE" && !data.items.tankKey && data.tankKeyPresent,
        run: data => {
            data.items.tankKey = true;
            return "Podnosisz kluczyki do czołgu.";
        }
    },
    {
        name: "pickUpKeycard",
        label: "Podnieś kartę",
        isAvailable: data => data.roomId === "OFFICE" && !data.items.keycard,
        run: data => {
            data.items.keycard = true;
            return "Podnosisz kartę.";
        }
    },
    {
        name: "openOffice",
        label: "Otwórz biuro",
        isVisible: data => nextToOffice(data) && !data.officeOpen,
        isAvailable: data => nextToOffice(data) && !data.officeOpen && data.items.key,
        hint: () => "Potrzebujesz klucza z kantorka.",
        run: data => {
            data.officeOpen = true;
            return "Otwierasz biuro.";
        }
    },
    {
        name: "extinguishFire",
        label: "Ugaś pożar",
        isVisible: data => data.roomId === "GENERATORS" && data.generatorFire,
        isAvailable: data => data.roomId === "GENERATORS" && data.generatorFire && data.items.bucket.filled,
        hint: () => "Potrzebujesz pełnego wiadra wody.",
        run: data => {
            data.items.bucket.filled = false;
            data.generatorFire = false;
            return "Gasisz generatory. Możesz teraz włączyć zasilanie z bezpiecznikiem.";
        }
    },
    {
        name: "startGenerator",
        label: "Włącz generator",
        isVisible: data => data.roomId === "GENERATORS" && !data.power,
        isAvailable: data => data.roomId === "GENERATORS" && !data.power && !data.generatorFire && data.items.fuse,
        hint: data => {
            if (data.generatorFire) return "Najpierw ugaś pożar.";
            return "Nie posiadasz bezpiecznika.";
        },
        run: data => {
            data.items.fuse = false;
            data.power = true;
            return "Włączasz generator. Światła wracają.";
        }
    },
    {
        name: "fillBucket",
        label: "Napełnij wiadro",
        isVisible: data => data.roomId === "BATHROOM" && !data.items.bucket.filled,
        isAvailable: data => data.roomId === "BATHROOM" && data.items.bucket.has && !data.items.bucket.filled,
        hint: () => "Co ty chcesz wypełnić? Nie masz wiadra.",
        run: data => {
            data.items.bucket.filled = true;
            return "Napełniasz wiadro.";
        }
    },
    {
        name: "eat",
        label: "Zjedz coś",
        cost: "?",
        isAvailable: data => data.roomId === "CANTEEN",
        run: data => {
            const food = randomItem(FOOD);
            const amount = randomInt(food.minEnergy, food.maxEnergy);
            changeEnergy(data, amount);
            const sign = amount >= 0 ? "+" : "";
            return "Zjadasz: " + food.name + ". Energia " + sign + amount + ".";
        }
    },
    {
        name: "escape",
        label: "Ucieknij",
        cost: "",
        isVisible: data => data.roomId === "START" || (data.roomId === "TANK_ROOM" && data.tankPresent),
        isAvailable: data => {
            if (data.roomId === "START") return data.items.keycard && data.power;
            if (data.roomId === "TANK_ROOM") return data.tankPresent && data.items.tankKey;
            return false;
        },
        hint: data => {
            if (data.roomId === "TANK_ROOM") return "Czołg nie odpali bez kluczyków.";
            if (!data.power) return "Bez zasilania czytnik kart nie działa.";
            return "Wyjście wymaga karty dostępu.";
        },
        run: data => {
            endGame(data, true);
            if (data.roomId === "TANK_ROOM") return "Wyjeżdżasz czołgiem przez ścianę! Wygrana!";
            return "Przykładasz kartę, drzwi się otwierają. Wygrana!";
        }
    }
];

const DESCRIPTIONS: Record<RoomId, (data: GameData) => string> = {
    START: data => data.power
        ? "Jest tu wyjście. Można je otworzyć kartą."
        : "Jest tu zablokowane wyjście. Bez zasilania czytnik kart nie działa.",
    GENERATORS: data => data.generatorFire
        ? "Generatory płoną. Gęsty dym unosi się pod sufitem."
        : "Generatory są ugaszone.",
    STORAGE: data => {
        const loot: Array<string> = [];
        for (const action of ACTIONS) {
            if (action.loot && action.isAvailable(data)) loot.push(action.loot);
        }
        if (loot.length === 0) return "Półki są puste.";
        if (loot.length === 1) return "Jest tutaj: " + loot[0] + ".";
        return "Są tutaj: " + loot.join(", ") + ".";
    },
    OFFICE: data => data.items.keycard ? "Puste biuro. Kartę już masz." : "Na biurku leży karta do wyjścia.",
    BATHROOM: () => "Jest tu kran z wodą.",
    CANTEEN: () => "Na stole leży jedzenie. Wygląda... różnie.",
    TANK_ROOM: data => data.tankPresent ? "Stoi tu czołg... Może działa?" : "Nic tu nie ma."
};

// Save validation
function checkConsistency(data: GameData) {
    const items = data.items;

    if (!Number.isInteger(data.energy) || data.energy < 0 || data.energy > MAX_ENERGY) {
        throw new Error("energia musi być liczbą całkowitą od 0 do " + MAX_ENERGY + ".");
    }
    if (items.bucket.filled && !items.bucket.has) throw new Error("niepoprawny stan wiadra.");

    let broken = false;
    if (data.finished !== (data.won || data.energy === 0)) broken = true;
    if (data.power && items.fuse) broken = true;
    if (data.power && data.generatorFire) broken = true;
    if ((items.keycard || data.roomId === "OFFICE") && !data.officeOpen) broken = true;
    if (data.officeOpen && !items.key) broken = true;
    if (items.tankKey && !data.tankKeyPresent) broken = true;
    if (broken) throw new Error("sprzeczny stan gry.");

    if (data.won) {
        const wonAtStart = data.roomId === "START" && items.keycard && data.power;
        const wonWithTank = data.roomId === "TANK_ROOM" && data.tankPresent && items.tankKey;
        if (!wonAtStart && !wonWithTank) throw new Error("brak warunków wygranej.");
    }
}

// The actual game record
export class Game {
    private data: GameData;

    constructor(data: GameData) {
        this.data = data;
    }

    static newGame(): Game {
        return new Game({
            roomId: "START",
            items: {
                key: false,
                bucket: { has: false, filled: false },
                keycard: false,
                fuse: false,
                tankKey: false
            },
            power: false,
            generatorFire: true,
            energy: MAX_ENERGY,
            officeOpen: false,
            tankPresent: Math.random() < TANK_CHANCE,
            tankKeyPresent: Math.random() < TANK_KEY_CHANCE,
            finished: false,
            won: false,
            map: generateMap()
        });
    }

    // loading saves
    static restore(data: GameData): Game {
        checkConsistency(data);
        return new Game(JSON.parse(JSON.stringify(data)));
    }

    get state(): GameData {
        return this.data;
    }

    // copy for saving
    snapshot(): GameData {
        return JSON.parse(JSON.stringify(this.data));
    }

    get exits(): Exits {
        return exitsOf(this.data);
    }

    visibleActions(): Array<ActionView> {
        const result: Array<ActionView> = [];
        if (this.data.finished) return result;

        for (const action of ACTIONS) {
            const visible = action.isVisible ? action.isVisible(this.data) : action.isAvailable(this.data);
            if (!visible) continue;

            const available = action.isAvailable(this.data);
            result.push({
                name: action.name,
                label: action.label,
                cost: action.cost ?? "-1",
                available: available,
                hint: !available && action.hint ? action.hint(this.data) : undefined
            });
        }
        return result;
    }

    perform(name: ActionName): string {
        const data = this.data;
        if (data.finished) return GAME_OVER_MESSAGE;

        const action = ACTIONS.find(a => a.name === name);
        if (!action) return "Nie możesz tego tutaj zrobić.";

        const visible = action.isVisible ? action.isVisible(data) : action.isAvailable(data);
        if (!visible) return "Nie możesz tego tutaj zrobić.";
        if (!action.isAvailable(data)) {
            return action.hint ? action.hint(data) : "Nie możesz tego teraz zrobić.";
        }

        const message = action.run(data);
        if (!data.finished) changeEnergy(data, -1);
        return message;
    }

    move(direction: Direction): string {
        const data = this.data;
        if (data.finished) return GAME_OVER_MESSAGE;

        const target = exitsOf(data)[direction];
        if (!target) return "Nie ma otwartego przejścia w tym kierunku.";
        if (target === "OFFICE" && !data.officeOpen) return "Biuro jest zamknięte. Otwórz je kluczem z kantorka.";

        data.roomId = target;
        changeEnergy(data, -1);
        return "Przechodzisz do pokoju " + ROOM_NAMES[target] + ".";
    }

    describeRoom(): string {
        return DESCRIPTIONS[this.data.roomId](this.data);
    }
}

export function isActionName(value: unknown): value is ActionName {
    return ACTIONS.some(a => a.name === value);
}
