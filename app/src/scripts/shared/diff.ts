/**
 * the difference of two texts line by line - without imports, for the versions of an item
 */
export interface DiffLine {
    kind: "same" | "added" | "removed";
    text: string;
}

/**
 * texts beyond it are compared as a whole - the comparison takes memory for every pair of lines (2000 lines ≈ 8 mb),
 * and the table counts in 16 bits, so it has to stay below 65535
 */
const lineMax = 2000;

/**
 * the lines of `to`, with the ones that were in `from` only in their place (the longest common subsequence)
 */
export function diffLines(from: string, to: string): DiffLine[] {
    const a = from === "" ? [] : from.split("\n");
    const b = to === "" ? [] : to.split("\n");
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) {
        start++;
    }
    let end = 0;
    while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) {
        end++;
    }
    const line = (kind: DiffLine["kind"], texts: string[]) => texts.map(text => ({ kind, text }));
    const middleA = a.slice(start, a.length - end);
    const middleB = b.slice(start, b.length - end);
    const middle: DiffLine[] = [];
    if (middleA.length > lineMax || middleB.length > lineMax) {
        middle.push(...line("removed", middleA), ...line("added", middleB));
    } else {
        const width = middleB.length + 1;
        const table = new Uint16Array((middleA.length + 1) * width);
        for (let i = middleA.length - 1; i >= 0; i--) {
            for (let j = middleB.length - 1; j >= 0; j--) {
                table[i * width + j] = middleA[i] === middleB[j]
                    ? table[(i + 1) * width + j + 1]! + 1
                    : Math.max(table[(i + 1) * width + j]!, table[i * width + j + 1]!);
            }
        }
        let i = 0;
        let j = 0;
        while (i < middleA.length && j < middleB.length) {
            if (middleA[i] === middleB[j]) {
                middle.push({ kind: "same", text: middleA[i]! });
                i++;
                j++;
            } else if (table[(i + 1) * width + j]! >= table[i * width + j + 1]!) {
                middle.push({ kind: "removed", text: middleA[i++]! });
            } else {
                middle.push({ kind: "added", text: middleB[j++]! });
            }
        }
        middle.push(...line("removed", middleA.slice(i)), ...line("added", middleB.slice(j)));
    }
    return [...line("same", a.slice(0, start)), ...middle, ...line("same", a.slice(a.length - end))];
}

/**
 * the changed lines with some around them - what is left out becomes `null`
 */
export function foldLines(lines: DiffLine[], around = 3): (DiffLine | null)[] {
    const shown = lines.map((_, index) => lines.slice(Math.max(0, index - around), index + around + 1).some(item => item.kind !== "same"));
    const result: (DiffLine | null)[] = [];
    lines.forEach(function (item, index) {
        if (shown[index]) {
            result.push(item);
        } else if (result.at(-1) !== null) {
            result.push(null);
        }
    });
    return result;
}
