// DOM

// Makes sure elemnt exists and is not null
export function requireElement<T extends Element>(selector: string, root: ParentNode = document): T {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error("Missing element " + selector);
    return element;
}

// Validation for lookups
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Random

// Retturns a shuffled copy
export function shuffle<T>(input: Array<T>): Array<T> {
    const array = input.slice();
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = array[i]!;
        array[i] = array[j]!;
        array[j] = temp;
    }
    return array;
}

export function randomItem<T>(array: Array<T>): T {
    return array[Math.floor(Math.random() * array.length)]!;
}

export function randomInt(min: number, max: number): number {
    return min + Math.floor(Math.random() * (max - min + 1));
}
