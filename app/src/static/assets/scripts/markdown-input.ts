/**
 * typing markdown in the editor: how a list or quote goes on and ends with enter, which characters get a closing one, and
 * the lists of the card of text
 */
import { insertEntry } from "./markdown-block.js";

/** a change of a text in a field: what replaces a part of it, and where the caret is afterwards */
export type MarkdownChange = { start: number; end: number; text: string; caret: number };

/**
 * enter in a text in markdown (its source): a list or quote goes on in the next line, an empty entry of it ends it - with
 * an empty line, as the text after it would belong to the entry otherwise. null where enter is a new line only
 */
export function continueMarkdown(text: string, caret: number): MarkdownChange | null {
    const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
    const lineEnd = text.indexOf("\n", caret) === -1 ? text.length : text.indexOf("\n", caret);
    const line = text.slice(lineStart, lineEnd);
    // within a block of code
    if ((text.slice(0, lineStart).match(/^[ \t>]*```/gm)?.length ?? 0) % 2 === 1) {
        return null;
    }
    const entry = /^[ \t>]*(?:[-+*]|\d{1,9}[.)])[ \t]+(?:\[[ x]\][ \t]+)?/i.exec(line);
    const prefix = entry?.[0] ?? /^[ \t]*>[ \t>]*/.exec(line)?.[0] ?? /^[ \t]+/.exec(line)?.[0];
    if (!prefix || caret < lineStart + prefix.length) {
        return null;
    }
    if (!line.slice(prefix.length).trim()) {
        const before = text.slice(0, lineStart);
        const blank = !prefix.trim() || !before || /\n[ \t]*\n$/.test(before) ? "" : "\n";
        return { start: lineStart, end: lineEnd, text: blank, caret: lineStart + blank.length };
    }
    if (!entry) {
        return { start: caret, end: caret, text: `\n${prefix}`, caret: caret + 1 + prefix.length };
    }
    const start = lineStart + prefix.length;
    // the lines after it that are indented belong to the entry
    const indent = /^[ \t]*/.exec(line)![0].length;
    const nested = /^\n([ \t]*)\S/.exec(text.slice(lineEnd))?.[1]!.length ?? 0;
    const result = insertEntry(text, { start, source: text.slice(start, caret) }, "", false, nested > indent);
    return result && { start: caret, end: text.length, text: result.text.slice(caret), caret: result.start };
}

/**
 * whether a space after the marker before the caret leaves its closing one without a use - it is the bullet of a list
 * or a character of its own then, e.g. `2 * 3`
 */
export function isLoneMarker(before: string, after: string): boolean {
    const marker = /(?:^|[\s\u200b])([*_])$/.exec(before)?.[1];
    return !!marker && after.startsWith(marker) && !after.startsWith(marker.repeat(2));
}

/** the character that closes another one - the same one for a quote or a marker */
export function getClosing(character: string): string {
    return ({ "{": "}", "(": ")", "[": "]" } as Record<string, string>)[character] ?? character;
}

/** a formatting typed in markdown: the source around its text, and the tag of its element */
export type TypedFormat = { length: number; tag: string; open: string; close: string; text: string };

/**
 * the formatting that ends at the end of a text, e.g. `**bold**` or a link - null without one
 */
export function readTypedFormat(before: string): TypedFormat | null {
    const code = /(?<!`)(`)([^`]+)`$/.exec(before);
    const match = code ?? /(?<!\*)(\*\*|\*)(?![\s*])((?:(?!\1).)*[^\s*])\1$/.exec(before)
        ?? /(?<![\p{L}\p{N}_])(__|_)(?![\s_])((?:(?!\1).)*[^\s_])\1$/u.exec(before)
        ?? /(?<!~)(~~)(?![\s~])((?:(?!~~).)*[^\s~])~~$/.exec(before);
    if (match) {
        const open = match[1]!;
        return { length: match[0].length, tag: code ? "code" : open === "~~" ? "del" : open.length === 2 ? "strong" : "em", open, close: open, text: match[2]! };
    }
    // only links that open a page - no javascript: or data: urls
    const link = /(?<!!)\[([^[\]]+)\]\(((?:https?:|mailto:|tel:|\/(?!\/)|#)[^()\s]*)\)$/i.exec(before);
    return link ? { length: link[0].length, tag: "a", open: "[", close: `](${link[2]})`, text: link[1]! } : null;
}

/**
 * what a typed character does: `skip` one that is there already (the closing one), `close` it with another one after it,
 * or only `insert` it - a marker after a word closes a formatting or belongs to the word (e.g. an apostrophe)
 */
export function getPairAction(character: string, before: string, after: string): "skip" | "close" | "insert" {
    const there = after.startsWith(character);
    if (")]}".includes(character)) {
        return there ? "skip" : "insert";
    }
    if ("{([".includes(character)) {
        return "close";
    }
    if (!"\"'`*_".includes(character)) {
        return "insert";
    }
    // the character before the ones just typed
    const previous = before.replace(/\u200b/g, "").replace(new RegExp(`\\${character}+$`), "").at(-1);
    if (previous && !/[\s([{"']/.test(previous)) {
        return there ? "skip" : "insert";
    }
    return there && "\"'".includes(character) ? "skip" : "close";
}

/**
 * the lines of a text that are a list as one, e.g. `<ol start="2"><li>…</li></ol>` - a list within one after the entry it
 * belongs to, as the browser indents it. the text of the entries stays as it is
 */
export function renderMarkdownList(source: string): string {
    const result: string[] = [];
    let open: { tag: string; indent: number }[] = [];
    let list = "";
    function close(length: number) {
        while (open.length > length) {
            list += `</${open.pop()!.tag}>`;
        }
    }
    function end() {
        if (list) {
            close(0);
            result.push(list);
            list = "";
        }
    }
    for (const line of source.split("\n")) {
        const match = /^(\s*)(?:-|(\d{1,9})\.)[ \t]+(.*)$/.exec(line);
        if (!match) {
            end();
            result.push(line);
            continue;
        }
        const indent = match[1]!.length;
        const tag = match[2] === undefined ? "ul" : "ol";
        // within an entry from two spaces on
        while (open.length > 1 && indent < open.at(-1)!.indent) {
            close(open.length - 1);
        }
        const current = open.at(-1);
        if (!current || indent >= current.indent + 2) {
            open.push({ tag, indent });
            list += tag === "ol" ? `<ol start="${Number(match[2])}">` : "<ul>";
        } else if (current.tag !== tag) {
            close(open.length - 1);
            open.push({ tag, indent: current.indent });
            list += tag === "ol" ? `<ol start="${Number(match[2])}">` : "<ul>";
        }
        list += `<li>${match[3]}</li>`;
    }
    end();
    return result.join("\n");
}

/**
 * the lists of the card of text as lines of markdown, before the rest of it is converted: each entry with its bullet or
 * number. a list, a quote, a heading or a divider begins a line, and an empty line is before a text that follows a list
 * or quote - it would belong to the last entry otherwise
 */
export function writeMarkdownList(root: HTMLElement) {
    for (const entry of root.querySelectorAll("li")) {
        // the browser keeps an empty entry open with a line break
        if (entry.lastChild?.nodeName === "BR") {
            entry.lastChild.remove();
        }
        let depth = -1;
        for (let parent = entry.parentElement; parent && parent !== root; parent = parent.parentElement) {
            depth += /^(UL|OL)$/.test(parent.tagName) ? 1 : 0;
        }
        const list = entry.parentElement;
        const index = Array.from(list?.children ?? []).filter(item => item.tagName === "LI").indexOf(entry);
        const bullet = list?.tagName === "OL" ? `${(Number(list.getAttribute("start")) || 1) + index}.` : "-";
        entry.prepend(`${"    ".repeat(Math.max(0, depth))}${bullet} `);
    }
    for (const block of root.querySelectorAll(":scope > :is(ul, ol, blockquote, h1, h2, h3, h4, h5, h6, hr)")) {
        // the card shows no line break before it, unless empty lines are between it and another one
        let previous = block.previousSibling;
        while (previous && (previous.nodeName === "BR" || (previous.nodeType === Node.TEXT_NODE && !previous.textContent))) {
            previous = previous.previousSibling;
        }
        if (block.previousSibling && !(previous && /^(UL|OL|BLOCKQUOTE|H[1-6]|HR)$/.test(previous.nodeName))) {
            block.before(document.createElement("br"));
        }
        if (!/^(UL|OL|BLOCKQUOTE)$/.test(block.tagName)) {
            continue;
        }
        let next = block.nextSibling;
        while (next?.nodeType === Node.TEXT_NODE && !next.textContent) {
            next = next.nextSibling;
        }
        const isText = next?.nodeType === Node.TEXT_NODE ? !next.textContent!.startsWith("\n") : !!next && /^(B|STRONG|I|EM|DEL|S|CODE|A|SPAN)$/.test(next.nodeName);
        if (isText) {
            block.after(document.createElement("br"));
        }
    }
}
