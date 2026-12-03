import { Game, isActionName, type ActionName } from "./engine.ts";
import { Direction, isDirection } from "./rooms.ts";
import { parseSave, serializeGame } from "./save.ts";
import { actionsEl, addLog, clearLog, dpadKeys, flashKey, menu, render, toggleMenu } from "./ui.ts";
import { requireElement } from "./util.ts";

const GAME_VERSION = "v0.3";
const AUTHOR = "Srodix";
const SAVE_FILE_NAME = "postep.json"; // DL filename

// Directions specified for keyboard control
const KEY_DIRECTIONS: Record<string, Direction> = {
    w: Direction.up, arrowup: Direction.up,
    s: Direction.down, arrowdown: Direction.down,
    a: Direction.left, arrowleft: Direction.left,
    d: Direction.right, arrowright: Direction.right
};

let game = Game.newGame();

// UI logging
function report(message: string) {
    addLog(message);
    if (game.state.finished) {
        if (game.state.won) addLog("Wygrana! Uciekłeś z serwerowni.");
        else addLog("Przegrana! Skończyła ci się energia.");
        addLog("Aby zagrać ponownie, otwórz menu (☰ / Esc) i wybierz „Zacznij od nowa”.");
    }
    render(game);
}


// Game control functions

function startNewGame() {
    game = Game.newGame();
    clearLog();
    addLog("Budzisz się w serwerowni. Wyjście jest zablokowane, a generatory płoną.");
    addLog("Ruch: WASD / strzałki. Akcje: klawisze 1–9 albo kliknięcie.");
    render(game);
}

function doMove(direction: Direction) {
    flashKey(direction);
    report(game.move(direction));
}

function doAction(name: ActionName) {
    report(game.perform(name));
}


// Load / Save

function saveGame() {
    const json = serializeGame(game);
    const file = new Blob([json], { type: "application/json" });

    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = SAVE_FILE_NAME;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);

    addLog("Zapisano grę do pliku " + SAVE_FILE_NAME + ".");
}

async function loadGame(file: File) {
    try {
        const text = await file.text();
        game = parseSave(text);
        clearLog();
        addLog("Wczytano zapis z pliku " + file.name + ".");
        render(game);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        addLog("Nie udało się wczytać zapisu: " + message);
    }
}


// UI

// Keyboard control; key capture
for (const key of dpadKeys) {
    key.addEventListener("click", () => {
        const dir = key.dataset.dir;
        if (isDirection(dir)) doMove(dir);
    });
}

// Detect clicked action button
actionsEl.addEventListener("click", event => {
    const target = event.target as HTMLElement;
    const button = target.closest<HTMLElement>("[data-action]");
    if (!button) return;
    const name = button.dataset.action;
    if (isActionName(name)) doAction(name);
});

// Some more keyboard shit
document.addEventListener("keydown", event => {
    if (menu.open) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    const key = event.key.toLowerCase();

    if (key === "escape") {
        event.preventDefault();
        toggleMenu(true);
        return;
    }

    const direction = KEY_DIRECTIONS[key];
    if (direction) {
        event.preventDefault();
        doMove(direction);
        return;
    }

    if (key >= "1" && key <= "9" && key.length === 1) {
        const action = game.visibleActions()[Number(key) - 1];
        if (action) doAction(action.name);
    }
});


// UI Load / Save (No fucking idea about half of this shit)

const loadInput = requireElement<HTMLInputElement>("#load-file");

requireElement<HTMLButtonElement>("#menu-open").addEventListener("click", () => toggleMenu(true));
requireElement<HTMLButtonElement>("#menu-close").addEventListener("click", () => toggleMenu(false));
requireElement<HTMLButtonElement>("#menu-resume").addEventListener("click", () => toggleMenu(false));
requireElement<HTMLButtonElement>("#menu-save").addEventListener("click", () => {
    saveGame();
    toggleMenu(false);
});
requireElement<HTMLButtonElement>("#menu-load").addEventListener("click", () => loadInput.click());
loadInput.addEventListener("change", () => {
    const file = loadInput.files ? loadInput.files[0] : undefined;
    loadInput.value = ""; // lets the same file be loaded again
    if (!file) return;
    toggleMenu(false);
    loadGame(file);
});
requireElement<HTMLButtonElement>("#menu-restart").addEventListener("click", () => {
    toggleMenu(false);
    startNewGame();
});

// Still don't fucking know what this is
menu.addEventListener("click", event => {
    if (event.target !== menu) return;
    const box = menu.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) toggleMenu(false);
});


// INIT

console.info("Ucieczka z serwerowni " + GAME_VERSION + " — " + AUTHOR);
startNewGame();
