/**
 * a block of a text in markdown edited in the preview of the content (content-preview-card): its elements as they are on
 * the page, back in markdown. the server gives each block with its source (see `MarkdownBlock` of scripts/editor/
 * markdown-block), only that source is replaced
 */

/** a block as the server marks it - see `MarkdownBlock` of scripts/editor/markdown-block */
export type PreviewBlock = {
    start: number;
    source: string;
    kind: "paragraph" | "heading" | "item";
    /** null for a block that is not edited in the preview */
    part: PreviewPart[] | null;
};

/** the source around the text of an element of a block */
export type PreviewPart = { tag: string; open: string; close: string };

/** an element the browser made anew (e.g. by undo) - known by its tag only */
const partDefault: Record<string, [string, string]> = {
    STRONG: ["**", "**"],
    B: ["**", "**"],
    EM: ["*", "*"],
    I: ["*", "*"],
    DEL: ["~~", "~~"],
    S: ["~~", "~~"],
    CODE: ["`", "`"]
};

/**
 * the elements of a block with their source - null if they are not the ones the server gave, e.g. after a script of the
 * website changed them
 */
export function matchBlockPart(element: Element[], part: PreviewPart[] | null): Map<Element, PreviewPart> | null {
    if (!part || element.length !== part.length || element.some((item, index) => item.tagName !== part[index]!.tag)) {
        return null;
    }
    return new Map(element.map((item, index) => [item, part[index]!]));
}

/**
 * the markdown of a block as it is on the page now. a character of its text that markdown would read as formatting is
 * escaped, so the text stays as it was typed
 */
export function toBlockMarkdown(root: Element, block: PreviewBlock, part: Map<Element, PreviewPart>): string {
    // the browser types spaces as non-breaking ones
    const keepSpace = /\u00a0|&nbsp;/.test(block.source);
    // holds the caret outside of a formatting that was typed
    const keepHolder = block.source.includes("\u200b");
    // `## ` or `- ` typed at the start of a paragraph makes it one - not for a text that is escaped already
    const keepStart = block.kind === "paragraph" && !/^(\d+)?\\/.test(block.source);
    const shown = root.textContent ?? "";
    const used = shown + Array.from(root.querySelectorAll("*"), element => getPart(element)).map(item => item ? item.open + item.close : "").join("");

    function getPart(element: Element): PreviewPart | null {
        const known = part.get(element);
        if (known) {
            return known;
        }
        const href = element.tagName === "A" ? element.getAttribute("href") : null;
        const [open, close] = href ? ["[", `](${href})`] : partDefault[element.tagName] ?? [];
        return open && close ? { tag: element.tagName, open, close } : null;
    }

    /**
     * the markdown of a text - `start`: it is the first one of a line
     */
    function escapeText(text: string, start: boolean, link: boolean): string {
        let result = text.replace(/\\(?=[!-/:-@[-`{-~]|$)/g, "\\\\");
        result = result.replace(/[*_~`]/g, (character, index: number) => {
            const before = result[index - 1] ?? "";
            const after = result[index + 1] ?? "";
            // one on its own formats nothing (e.g. a footnote), nor one between spaces or within a word (snake_case)
            const single = used.split(character).length <= 2;
            const spaced = /\s/.test(before) && /\s/.test(after);
            const inside = character === "_" && /[\p{L}\p{N}]/u.test(before) && /[\p{L}\p{N}]/u.test(after);
            return character !== "`" && (spaced || inside) || single ? character : `\\${character}`;
        });
        if (link) {
            result = result.replace(/[[\]]/g, "\\$&");
        } else if (/\]\s*[([]/.test(shown)) {
            result = result.replace(/\[/g, "\\[");
        }
        result = result.replace(/<(?=[a-z/!?])/gi, "\\<").replace(/&(?=#?\w+;)/g, "&amp;");
        if (block.kind === "heading") {
            return result;
        }
        // what would make another block of the line
        return result.split("\n").map((line, index) => index === 0 && !start ? line : line
            .replace(index === 0 && keepStart ? /(?!)/ : /^(\s*)(#{1,6}(?=\s|$)|>|[-+*](?=\s|$)|[-=_*]{2,}\s*$|\[[ x]\](?=\s)|\[[^\]]+\]:)/i, "$1\\$2")
            .replace(index === 0 && keepStart ? /(?!)/ : /^(\s*\d{1,9})([.)])(?=\s|$)/, "$1\\$2")
        ).join("\n");
    }

    function convert(parent: Node, start: boolean, link: boolean): string {
        let result = "";
        for (const node of parent.childNodes) {
            const first = result === "" ? start : result.endsWith("\n");
            if (node.nodeType === Node.TEXT_NODE) {
                let text = (node.nodeValue ?? "").replace(/[ \t]*\n\s*/g, block.kind === "paragraph" ? "\n" : " ");
                if (!keepSpace) {
                    text = text.replace(/\u00a0/g, " ");
                }
                if (!keepHolder) {
                    text = text.replace(/\u200b/g, "");
                }
                result += escapeText(first ? text.replace(/^\n/, "") : text, first, link);
                continue;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) {
                continue;
            }
            const element = node as Element;
            const source = getPart(element);
            if (element.tagName === "BR") {
                // one of the browser only keeps an empty line open
                result += source?.open ?? "";
                continue;
            }
            if (!source) {
                result += convert(element, first, link);
                continue;
            }
            if (element.tagName === "CODE") {
                result += toCode(element.textContent ?? "", source);
                continue;
            }
            // an address is its own text
            const address = element.tagName === "A" && !source.open.startsWith("[");
            const inner = address ? element.textContent ?? "" : convert(element, false, link || element.tagName === "A");
            // a space at the end of a bold text would keep it from being one
            const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
            if (!core) {
                result += before! + after!;
                continue;
            }
            // a `!` before a link would make it an image
            if (source.open.startsWith("[") && !before) {
                result = result.replace(/!$/, "\\!");
            }
            result += before! + source.open + core + source.close + after!;
        }
        return result;
    }

    /**
     * code is written as it is - within more backticks than it holds
     */
    function toCode(text: string, source: PreviewPart): string {
        if (!text.trim()) {
            return text;
        }
        if (!text.includes("`")) {
            return source.open + text + source.close;
        }
        const fence = "`".repeat(Math.max(...Array.from(text.matchAll(/`+/g), match => match[0].length)) + 1);
        return `${fence} ${text} ${fence}`;
    }

    const result = convert(root, true, false).trim();
    // the `#` at the end of a heading close it
    return block.kind === "heading" ? result.replace(/(\s|^)(#+)$/, "$1\\$2") : result;
}

/** what is before the text of an entry of a list in its line, e.g. `> 2. [ ] ` */
type EntryPrefix = { lineStart: number; lead: string; bullet: string; number: number | null; space: string; task: boolean };

/**
 * what is before the text of an entry - null for a block that is none, or one that does not begin its line
 */
function readEntryPrefix(text: string, start: number): EntryPrefix | null {
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const match = /^([\s>]*)([-+*]|(\d{1,9})[.)])([ \t]+)(\[[ x]\]\s+)?$/i.exec(text.slice(lineStart, start));
    return match ? { lineStart, lead: match[1]!, bullet: match[2]!, number: match[3] ? Number(match[3]) : null, space: match[4]!, task: !!match[5] } : null;
}

/** whether a new entry can follow the one of a block - see `insertEntry` */
export function isEntry(text: string, block: PreviewBlock): boolean {
    return block.kind === "item" && readEntryPrefix(text, block.start) !== null;
}

/**
 * the text with a new entry after the text of another one, and where its source starts. `loose`: the entries are
 * paragraphs with an empty line between them, `nested`: what is within the entry (e.g. a list) belongs to the new one
 */
export function insertEntry(text: string, block: Pick<PreviewBlock, "start" | "source">, source: string, loose: boolean, nested: boolean): { text: string; start: number } | null {
    const prefix = readEntryPrefix(text, block.start);
    if (!prefix) {
        return null;
    }
    const end = block.start + block.source.length;
    let { bullet } = prefix;
    let rest = text.slice(end);
    if (prefix.number !== null) {
        const number = `${prefix.number + 1}`;
        // a list may have the same number for all
        if (!renumber(rest, prefix, prefix.number, 0)) {
            bullet = number + bullet.slice(-1);
            rest = renumber(rest, prefix, prefix.number + 1, 1, nested && number.length > `${prefix.number}`.length) ?? rest;
        }
    }
    const before = `${text.slice(0, end)}${loose ? `\n${prefix.lead.trimEnd()}` : ""}\n${prefix.lead}${bullet}${prefix.space}${prefix.task ? "[ ] " : ""}`;
    return { text: before + source + rest, start: before.length };
}

/**
 * the text without the line of an entry - null for a block that is none
 */
export function removeEntry(text: string, block: Pick<PreviewBlock, "start" | "source">, loose: boolean): string | null {
    const prefix = readEntryPrefix(text, block.start);
    if (!prefix) {
        return null;
    }
    let before = text.slice(0, prefix.lineStart).replace(/\n$/, "");
    if (loose) {
        before = before.replace(/\n[ \t>]*$/, "");
    }
    let rest = text.slice(block.start + block.source.length);
    if (prefix.number !== null) {
        rest = renumber(rest, prefix, prefix.number + 1, -1) ?? rest;
    }
    return before ? before + rest : rest.replace(/^\n+/, "");
}

/**
 * the rest of a list with the numbers of its entries moved by `delta`, as long as they go on from `expected`. the lines
 * within an entry whose number gets longer are indented by one more, as they would not belong to it otherwise - `grown`:
 * the ones of the entry before as well. null if nothing changes
 */
function renumber(rest: string, prefix: Pick<EntryPrefix, "lead" | "bullet">, expected: number, delta: number, grown: boolean = false): string | null {
    const line = rest.split("\n");
    let found = false;
    // the first one is the end of the line of the entry
    for (let index = 1; index < line.length; index++) {
        const current = line[index]!;
        const inner = current.startsWith(prefix.lead) ? current.slice(prefix.lead.length) : null;
        const match = inner === null ? null : /^(\d{1,9})([.)])(?=\s|$)/.exec(inner);
        if (match) {
            if (Number(match[1]) !== expected || match[2] !== prefix.bullet.slice(-1)) {
                break;
            }
            const number = `${expected + delta}`;
            line[index] = prefix.lead + number + inner!.slice(match[1]!.length);
            grown = number.length > match[1]!.length;
            found = true;
            expected++;
        } else if (/[^\s>]/.test(current)) {
            if (inner === null || !/^\s/.test(inner)) {
                break;
            }
            if (grown) {
                line[index] = `${prefix.lead} ${inner}`;
                found = true;
            }
        }
    }
    return found ? line.join("\n") : null;
}

/**
 * the text with the numbers of a list closed up after `removed` lines were deleted at the caret - null if no number is
 * missing there
 */
export function closeNumberGap(text: string, caret: number, removed: number): string | null {
    const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
    const line = text.slice(0, lineStart).split("\n").slice(0, -1);
    const read = (value: string) => /^([\s>]*)((\d{1,9})[.)])(?=\s|$)/.exec(value);
    const lineEnd = text.indexOf("\n", caret) === -1 ? text.length : text.indexOf("\n", caret);
    // the entry at the caret goes on from the one before it, or the one after it from the one at the caret
    const current = read(text.slice(lineStart, lineEnd));
    let before = current;
    let end = lineEnd;
    for (let position = lineStart, index = line.length - 1; index >= 0; index--) {
        position -= line[index]!.length + 1;
        const entry = read(line[index]!);
        if (entry && (!current || entry[1] === current[1])) {
            if (!current || Number(current[3]) === Number(entry[3]) + 1 + removed) {
                before = entry;
                end = position + line[index]!.length;
            }
            break;
        }
        // the list ends at a text that is not indented
        if (/^[^\s>]/.test(line[index]!)) {
            break;
        }
    }
    if (!before) {
        return null;
    }
    const rest = renumber(text.slice(end), { lead: before[1]!, bullet: before[2]! }, Number(before[3]) + 1 + removed, -removed);
    return rest === null ? null : text.slice(0, end) + rest;
}
