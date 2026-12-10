import type { InitializeCompareLine, InitializeCompareRow } from "@src/types/index.js";

/** above this the lines are not compared one by one, the item is shown as replaced as a whole */
const cellLimit = 4_000_000;

/** the unchanged lines kept around a change - the ones between are collapsed */
const context = 3;

/**
 * the lines of the item (`current`) against the ones of the extension (`delivered`): the longest common subsequence,
 * every other line is removed (only in the item) or added (only in the extension) - removed before added within a change
 */
export function diffLines(current: string[], delivered: string[]): InitializeCompareLine[] {
    const n = current.length;
    const m = delivered.length;
    // the common lines at the start and the end need no table
    let start = 0;
    while (start < n && start < m && current[start] === delivered[start]) {
        start++;
    }
    let end = 0;
    while (end < n - start && end < m - start && current[n - 1 - end] === delivered[m - 1 - end]) {
        end++;
    }
    const a = current.slice(start, n - end);
    const b = delivered.slice(start, m - end);
    const middle: ("same" | "removed" | "added")[] = [];
    if (a.length * b.length > cellLimit) {
        middle.push(...a.map(() => "removed" as const), ...b.map(() => "added" as const));
    } else {
        // length[i][j]: the common lines of a from i and b from j
        const width = b.length + 1;
        const length = new Uint32Array((a.length + 1) * width);
        for (let i = a.length - 1; i >= 0; i--) {
            for (let j = b.length - 1; j >= 0; j--) {
                length[i * width + j] = a[i] === b[j]
                    ? length[(i + 1) * width + j + 1]! + 1
                    : Math.max(length[(i + 1) * width + j]!, length[i * width + j + 1]!);
            }
        }
        let i = 0;
        let j = 0;
        const removed: "removed"[] = [];
        const added: "added"[] = [];
        const flush = () => {
            middle.push(...removed.splice(0), ...added.splice(0));
        };
        while (i < a.length || j < b.length) {
            if (i < a.length && j < b.length && a[i] === b[j]) {
                flush();
                middle.push("same");
                i++;
                j++;
            } else if (j >= b.length || (i < a.length && length[(i + 1) * width + j]! >= length[i * width + j + 1]!)) {
                removed.push("removed");
                i++;
            } else {
                added.push("added");
                j++;
            }
        }
        flush();
    }
    const type = [
        ...current.slice(0, start).map(() => "same" as const),
        ...middle,
        ...current.slice(n - end).map(() => "same" as const)
    ];
    const line: InitializeCompareLine[] = [];
    let numberCurrent = 0;
    let numberDelivered = 0;
    for (const item of type) {
        switch (item) {
            case "same":
                line.push({ type: item, sign: " ", text: current[numberCurrent]!, number_current: ++numberCurrent, number_delivered: ++numberDelivered });
                break;
            case "removed":
                line.push({ type: item, sign: "-", text: current[numberCurrent]!, number_current: ++numberCurrent, number_delivered: null });
                break;
            case "added":
                line.push({ type: item, sign: "+", text: delivered[numberDelivered]!, number_current: null, number_delivered: ++numberDelivered });
                break;
        }
    }
    return line;
}

/** the lines side by side: a change pairs its removed lines with its added ones, the longer side leaves gaps */
export function toSplit(line: InitializeCompareLine[]): InitializeCompareRow[] {
    const row: InitializeCompareRow[] = [];
    let index = 0;
    while (index < line.length) {
        const item = line[index]!;
        if (item.type === "same") {
            row.push({
                type: "same",
                current: { text: item.text, number: item.number_current!, change: false },
                delivered: { text: item.text, number: item.number_delivered!, change: false }
            });
            index++;
            continue;
        }
        const removed: InitializeCompareLine[] = [];
        const added: InitializeCompareLine[] = [];
        while (index < line.length && line[index]!.type === "removed") {
            removed.push(line[index++]!);
        }
        while (index < line.length && line[index]!.type === "added") {
            added.push(line[index++]!);
        }
        for (let pair = 0; pair < Math.max(removed.length, added.length); pair++) {
            const left = removed[pair];
            const right = added[pair];
            row.push({
                type: "change",
                current: left ? { text: left.text, number: left.number_current!, change: true } : null,
                delivered: right ? { text: right.text, number: right.number_delivered!, change: true } : null
            });
        }
    }
    return row;
}

/**
 * collapses the unchanged rows far from a change into one row that tells how many there are - `skip` builds it
 */
export function collapse<T extends { type: string }>(row: T[], skip: (count: number) => T): T[] {
    const result: T[] = [];
    let index = 0;
    while (index < row.length) {
        if (row[index]!.type !== "same") {
            result.push(row[index++]!);
            continue;
        }
        let end = index;
        while (end < row.length && row[end]!.type === "same") {
            end++;
        }
        const keepStart = index === 0 ? 0 : context;
        const keepEnd = end === row.length ? 0 : context;
        if (end - index > keepStart + keepEnd + 1) {
            result.push(...row.slice(index, index + keepStart));
            result.push(skip(end - index - keepStart - keepEnd));
            result.push(...row.slice(end - keepEnd, end));
        } else {
            result.push(...row.slice(index, end));
        }
        index = end;
    }
    return result;
}
