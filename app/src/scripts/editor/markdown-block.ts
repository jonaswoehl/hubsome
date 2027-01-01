import { marked, type Token, type Tokens } from "marked";

/**
 * a block of a text in markdown the preview of the content can edit where it is - a paragraph, a heading or a text of a
 * list. only its source is replaced, the rest of the text stays as it was written
 */
export type MarkdownBlock = {
    /** where its source starts in the text */
    start: number;
    /** its source, without what makes it a block (e.g. the `#` of a heading) */
    source: string;
    kind: "paragraph" | "heading" | "item";
    /**
     * the source around the text of each element within it (e.g. a bold text, a link), in the order of the page - so a
     * link keeps its target. a line break has no text, its source is the one before. null for a block that is not edited
     * there, as it would lose something (e.g. an image, html or an expression of handlebars) - the editor shows it
     */
    part: { tag: string; open: string; close: string }[] | null;
};

const inlineTag: Record<string, string> = { strong: "STRONG", em: "EM", del: "DEL", codespan: "CODE", link: "A", br: "BR" };

/** a token with the ones within it - not every type of marked has them */
type TokenParent = { tokens?: Token[] };

/** the blocks that are searched for the blocks within them */
const container = ["list", "blockquote"];

/**
 * converts a text in markdown into html as `marked.parse` does, each block of text within the marks `toMark` gives for
 * it: one that opens it and one that closes it. a block whose source is not found has the marks of null, so a click on
 * it still finds its card. a block with a part of an expression of handlebars only has none, as a mark could end up
 * within the expression
 */
export function parseMarkdownBlock(markdown: string, toMark: (block: MarkdownBlock | null) => [string, string]): string {
    const token = marked.lexer(markdown);
    // the position of a block is the sum of the ones before - not so for a text the lexer changed (e.g. \r\n)
    const exact = token.map(item => item.raw).join("") === markdown;
    let position = 0;
    for (const item of token) {
        markBlock(item, { start: position, end: position + item.raw.length, lost: !exact });
        position += item.raw.length;
    }
    return marked.parser(token);

    /**
     * marks a block, or the ones within it. `cursor.start` moves behind it - `lost` once the position of a block
     * within another one is not known, the ones after it are not edited then
     */
    function markBlock(item: Token, cursor: { start: number; end: number; lost: boolean }, kind: MarkdownBlock["kind"] = "paragraph") {
        if (item.type === "list") {
            for (const entry of (item as Tokens.List).items) {
                // behind the bullet or number - a text like it would be found there
                const bullet = /^[\s>]*(?:[-+*]|\d{1,9}[.)])/.exec(markdown.slice(cursor.start, cursor.end));
                cursor.lost ||= !bullet;
                cursor.start += bullet?.[0].length ?? 0;
                // an empty entry - it can be written in the preview, or taken out
                const space = /^[ \t]+(?=\n|$)/.exec(markdown.slice(cursor.start, cursor.end))?.[0].length;
                if (entry.tokens.length === 0 && !cursor.lost && space) {
                    const [open, close] = toMark({ start: cursor.start + space, source: "", kind: "item", part: [] });
                    entry.tokens.push({ type: "text", raw: "", text: "", tokens: [toHtml(open), toHtml(close)] });
                    continue;
                }
                for (const child of entry.tokens) {
                    markBlock(child, cursor, "item");
                }
            }
            return;
        }
        if (container.includes(item.type)) {
            for (const child of (item as TokenParent).tokens ?? []) {
                markBlock(child, cursor, kind);
            }
            return;
        }
        if (item.type === "checkbox") {
            const index = markdown.indexOf(item.raw.trim(), cursor.start);
            cursor.lost ||= index === -1 || index >= cursor.end;
            cursor.start = index + item.raw.trim().length;
            return;
        }
        if (item.type === "space") {
            return;
        }
        const inline = (item as TokenParent).tokens;
        if (!["paragraph", "heading", "text"].includes(item.type) || !inline) {
            // e.g. code or a table - its lines are not searched, so what follows within the same block is not found
            cursor.lost = true;
            return;
        }
        const source = inline.map(child => child.raw).join("");
        const found = cursor.lost ? null : locate(source, cursor);
        if (!hasWholeExpression(source)) {
            return;
        }
        const shown = found && markdown.slice(found.start, found.end);
        const part = shown === source && !/\{\{|&#123;/.test(source) ? readPart(inline) : null;
        const block = found && shown?.trim()
            ? { start: found.start, source: shown, kind: item.type === "heading" ? "heading" as const : kind, part }
            : null;
        const [open, close] = toMark(block);
        (item as TokenParent).tokens = [toHtml(open), ...inline, toHtml(close)];
    }

    /**
     * where the source of a block is in the text, behind which the cursor moves - with what is before its lines, if
     * they are indented or quoted. null for one that is not found
     */
    function locate(source: string, cursor: { start: number; end: number; lost: boolean }): { start: number; end: number } | null {
        const whole = markdown.indexOf(source, cursor.start);
        // only what makes a block may be before it
        if (whole !== -1 && whole + source.length <= cursor.end && /^[\s>#]*$/.test(markdown.slice(cursor.start, whole))) {
            cursor.start = whole + source.length;
            return { start: whole, end: cursor.start };
        }
        let start: number | null = null;
        for (const line of source.split("\n")) {
            const index = markdown.indexOf(line.trim(), cursor.start);
            if (index === -1 || index >= cursor.end) {
                cursor.lost = true;
                return null;
            }
            start ??= index;
            cursor.start = index + line.trim().length;
        }
        return start === null ? null : { start, end: cursor.start };
    }
}

/**
 * whether each expression of handlebars in a block starts and ends in it, also the ones with a content (`{{#if}}`)
 */
function hasWholeExpression(source: string): boolean {
    const expression = source.match(/\{\{[\s\S]*?\}\}/g) ?? [];
    const open = expression.filter(item => /^\{\{~?#/.test(item)).length;
    return !/\{\{|\}\}/.test(source.replace(/\{\{[\s\S]*?\}\}/g, ""))
        && open === expression.filter(item => /^\{\{~?\//.test(item)).length
        && (open > 0 || !expression.some(item => /^\{\{~?\s*(\^|else\b)/.test(item)));
}

/**
 * the source around the elements of a block - null for a block with something that is not edited as a text
 */
function readPart(token: Token[]): MarkdownBlock["part"] {
    const part: NonNullable<MarkdownBlock["part"]> = [];
    for (const item of token) {
        if (item.type === "text" || item.type === "escape") {
            continue;
        }
        const tag = inlineTag[item.type];
        if (!tag) {
            return null;
        }
        if (item.type === "br") {
            part.push({ tag, open: item.raw, close: "" });
            continue;
        }
        // an address the sanitizer takes out of the page
        if (item.type === "link" && (/^\s*\/\//.test(item.href) || /^\s*(?!https?:|mailto:|tel:)[a-z][a-z0-9+.-]*:/i.test(item.href))) {
            return null;
        }
        const inline = (item as TokenParent).tokens ?? [];
        const inner = item.type === "codespan" ? item.text as string : inline.map(child => child.raw).join("");
        // a link is `[text](address)`, or the address itself
        const index = item.raw.indexOf(inner, item.type === "link" && item.raw.startsWith("[") ? 1 : 0);
        const child = item.type === "codespan" ? [] : readPart(inline);
        if (!inner || index === -1 || !child) {
            return null;
        }
        part.push({ tag, open: item.raw.slice(0, index), close: item.raw.slice(index + inner.length) }, ...child);
    }
    return part;
}

/**
 * a mark as a part of a block, written as it is
 */
function toHtml(mark: string): Tokens.HTML {
    return { type: "html", raw: mark, text: mark, pre: false, block: false };
}
