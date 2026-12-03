import { MAX_ENERGY, type Game } from "./engine.ts";
import { DIRECTIONS, ROOM_NAMES, isDirection, type Direction } from "./rooms.ts";
import { requireElement } from "./util.ts";

const MAX_LOG_LINES = 6;

// Used for bar color
const LOW_ENERGY = MAX_ENERGY / 2;
const CRITICAL_ENERGY = MAX_ENERGY / 4;

const ARROWS: Record<Direction, string> = {
    up: "↑",
    down: "↓",
    left: "←",
    right: "→"
};

// All required elements
export const menu = requireElement<HTMLDialogElement>("#menu");
export const actionsEl = requireElement<HTMLElement>("#actions");
export const dpadKeys = Array.from(document.querySelectorAll<HTMLButtonElement>(".dpad [data-dir]"));
const mapCells = Array.from(document.querySelectorAll<HTMLElement>("#map .cell"));
const roomNameEl = requireElement<HTMLElement>("#room-name");
const roomDescEl = requireElement<HTMLElement>("#room-desc");
const badgesEl = requireElement<HTMLElement>("#room-badges");
const exitsEl = requireElement<HTMLElement>("#exits");
const energyEl = requireElement<HTMLElement>("#energy");
const energyBar = requireElement<HTMLElement>("#energy-bar");
const inventoryEl = requireElement<HTMLElement>("#inventory");
const logEl = requireElement<HTMLElement>("#log");

requireElement<HTMLElement>("#energy-max").textContent = "/ " + MAX_ENERGY;

export function toggleMenu(open: boolean) {
    if (open && !menu.open) menu.showModal();
    if (!open && menu.open) menu.close();
}

export function addLog(message: string) {
    const oldLines = logEl.querySelectorAll(".log-line");
    oldLines.forEach(line => line.classList.add("old"));

    const line = document.createElement("p");
    line.className = "log-line";
    line.textContent = "› " + message;
    logEl.append(line);

    const lines = logEl.querySelectorAll(".log-line");
    for (let i = 0; i < lines.length - MAX_LOG_LINES; i++) {
        lines[i]!.remove();
    }
}

export function clearLog() {
    logEl.innerHTML = "";
}

function renderEnergy(energy: number) {
    energyEl.textContent = String(energy);
    energyBar.style.setProperty("--energy", (energy / MAX_ENERGY) * 100 + "%");
    energyBar.classList.toggle("low", energy < LOW_ENERGY && energy >= CRITICAL_ENERGY);
    energyBar.classList.toggle("critical", energy < CRITICAL_ENERGY);
}

function setInventoryItem(name: string, owned: boolean, badgeText?: string): HTMLElement {
    const item = requireElement<HTMLElement>('[data-item="' + name + '"]', inventoryEl);
    item.classList.toggle("owned", owned);

    const oldBadge = item.querySelector(".item-state");
    if (oldBadge) oldBadge.remove();

    if (badgeText) {
        const badge = document.createElement("span");
        badge.className = "item-state";
        badge.textContent = badgeText;
        item.append(badge);
    }
    return item;
}

function renderInventory(game: Game) {
    const items = game.state.items;

    let bucketText: string | undefined;
    if (items.bucket.has) bucketText = items.bucket.filled ? "pełne" : "puste";

    setInventoryItem("key", items.key);
    setInventoryItem("bucket", items.bucket.has, bucketText);
    setInventoryItem("fuse", items.fuse);
    setInventoryItem("keycard", items.keycard);

    const tankKey = setInventoryItem("tankKey", items.tankKey);
    const label = requireElement<HTMLElement>(".item-label", tankKey);
    label.textContent = items.tankKey ? "🗝️ Kluczyki do czołgu" : "❔ ???";
}

function renderMap(game: Game) {
    const state = game.state;
    for (const cell of mapCells) {
        const row = state.map.grid[Number(cell.dataset.row)];
        const id = row ? row[Number(cell.dataset.col)] ?? null : null;

        cell.textContent = id ? ROOM_NAMES[id] : "";
        cell.classList.toggle("empty", id === null);
        cell.classList.toggle("here", id === state.roomId);
        cell.classList.toggle("locked", id === "OFFICE" && !state.officeOpen);
        cell.classList.toggle("fire", id === "GENERATORS" && state.generatorFire);
    }
}

function renderActions(game: Game) {
    // remember which button had focus so keyboard users dont lose it
    const focused = document.activeElement;
    let focusedAction: string | undefined;
    let hadFocus = false;
    if (focused instanceof HTMLElement && actionsEl.contains(focused)) {
        hadFocus = true;
        focusedAction = focused.dataset.action;
    }

    actionsEl.innerHTML = "";
    const buttons: Array<HTMLButtonElement> = [];
    const actions = game.visibleActions();

    for (let i = 0; i < actions.length; i++) {
        const action = actions[i]!;
        const button = document.createElement("button");
        button.className = action.available ? "action" : "action unavailable";
        button.dataset.action = action.name;
        if (action.hint) button.title = action.hint;

        const key = document.createElement("span");
        key.className = "action-key";
        key.textContent = String(i + 1);
        button.append(key, " " + action.label + " ");

        if (action.cost) {
            const cost = document.createElement("span");
            cost.className = "cost";
            cost.textContent = action.cost;
            button.append(cost);
        }

        actionsEl.append(button);
        buttons.push(button);
    }

    if (hadFocus && buttons.length > 0) {
        const sameButton = buttons.find(b => b.dataset.action === focusedAction);
        if (sameButton) sameButton.focus();
        else buttons[0]!.focus();
    }
}

function addBadge(text: string, danger: boolean) {
    const badge = document.createElement("span");
    badge.className = danger ? "badge badge-danger" : "badge";
    badge.textContent = text;
    badgesEl.append(badge);
}

function renderRoom(game: Game) {
    const state = game.state;
    roomNameEl.textContent = ROOM_NAMES[state.roomId];
    roomDescEl.textContent = game.describeRoom();

    badgesEl.innerHTML = "";
    if (state.finished) {
        if (state.won) addBadge("🏆 Wygrana", false);
        else addBadge("💀 Brak energii", true);
    }
    if (state.roomId === "GENERATORS" && state.generatorFire) addBadge("🔥 Pożar", true);
    if (state.roomId === "GENERATORS" && state.power) addBadge("⚡ Generator działa", false);
    if (state.roomId === "TANK_ROOM" && state.tankPresent) addBadge("🛡️ Czołg", false);

    renderActions(game);

    exitsEl.innerHTML = "";
    for (const direction of DIRECTIONS) {
        const target = game.exits[direction];
        if (!target) continue;
        const li = document.createElement("li");
        li.textContent = ARROWS[direction] + " " + ROOM_NAMES[target];
        if (target === "OFFICE" && !state.officeOpen) li.textContent += " (zamknięte)";
        exitsEl.append(li);
    }

    for (const key of dpadKeys) {
        const dir = key.dataset.dir;
        key.disabled = state.finished || !isDirection(dir) || !game.exits[dir];
    }
}

export function render(game: Game) {
    document.body.classList.toggle("no-power", !game.state.power);
    renderEnergy(game.state.energy);
    renderInventory(game);
    renderMap(game);
    renderRoom(game);
}

export function flashKey(direction: Direction) {
    const key = dpadKeys.find(k => k.dataset.dir === direction);
    if (!key) return;
    key.classList.add("pressed");
    setTimeout(() => key.classList.remove("pressed"), 120);
}
