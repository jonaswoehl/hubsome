/**
 * marks a part of a text in markdown in its editor - the lines of a block picked or edited in the preview of the content
 * (content-preview). a highlight of css (`::highlight(content-preview-block)` of main.css), so neither the text nor its
 * elements change. it is gone once the editor shows its text anew
 */

const highlightName = "content-preview-block";
let clearTimer = 0;

/**
 * marks the part of the text from `start` to `end` (in its source) in a card of text or the control of a field. gives
 * its range, e.g. to scroll to it - null if the editor does not show it
 */
export function markMarkdown(element: HTMLElement, start: number, end: number): Range | null {
    window.clearTimeout(clearTimer);
    clearMark();
    const source = element.querySelector<HTMLInputElement>(":scope > input.data-card")?.value ?? "";
    // the card of markdown shows its source over the field it is typed in, the other ones the text it makes
    const plain = element.querySelector<HTMLElement>(":scope > .preview");
    const content = element.querySelector<HTMLElement>(":scope > .content");
    const range = plain ? findSource(plain, source, start, end) : content ? findText(content, source, start, end) : null;
    if (range && "highlights" in CSS) {
        CSS.highlights.set(highlightName, new Highlight(range));
    }
    return range;
}

/**
 * takes the mark away after a while
 */
export function clearMarkdownMark(delay: number) {
    window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(clearMark, delay);
}

/**
 * scrolls the editor to a part it does not show in full - to the middle of the area that scrolls it
 */
export function revealRange(range: Range) {
    let scroller = range.startContainer.parentElement;
    while (scroller && !(/auto|scroll/.test(window.getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight)) {
        scroller = scroller.parentElement;
    }
    scroller ??= document.scrollingElement as HTMLElement;
    const rect = range.getBoundingClientRect();
    const isPage = scroller === document.scrollingElement;
    const top = Math.max(0, isPage ? 0 : scroller.getBoundingClientRect().top);
    const bottom = Math.min(window.innerHeight, top + scroller.clientHeight);
    if (rect.top >= top && rect.bottom <= bottom) {
        return;
    }
    // one higher than the area starts at its top
    const offset = Math.max(16, (bottom - top - rect.height) / 2);
    scroller.scrollBy({ top: rect.top - top - offset, behavior: "smooth" });
}

function clearMark() {
    if ("highlights" in CSS) {
        CSS.highlights.delete(highlightName);
    }
}

/**
 * the lines of a part in the source as it is shown - the same characters, with an element for each end of a line
 */
function findSource(root: HTMLElement, source: string, start: number, end: number): Range | null {
    const lineStart = source.lastIndexOf("\n", start - 1) + 1;
    const lineEnd = source.indexOf("\n", end) === -1 ? source.length : source.indexOf("\n", end);
    const range = document.createRange();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let position = 0;
    let found = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === Node.ELEMENT_NODE) {
            position += (node as Element).tagName === "BR" ? 1 : 0;
            continue;
        }
        const text = (node as Text).data;
        // shown before the source changed
        if (!source.startsWith(text, position) && position + text.length <= source.length) {
            return null;
        }
        if (!found && lineStart < position + text.length) {
            range.setStart(node, Math.max(0, lineStart - position));
            found = true;
        }
        if (found && lineEnd <= position + text.length) {
            range.setEnd(node, lineEnd - position);
            return range;
        }
        position += text.length;
    }
    return null;
}

/**
 * a part in the text the editor makes of the source. it leaves out characters of the formatting and the addresses of
 * links, but no letter or digit - so the part is found by how many of them are before it
 */
function findText(root: HTMLElement, source: string, start: number, end: number): Range | null {
    const before = toLetter(source.slice(0, start)).length;
    const part = toLetter(source.slice(0, end)).slice(before);
    if (!part) {
        return null;
    }
    const range = document.createRange();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let position = 0;
    let shown = "";
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        for (const match of node.data.matchAll(/[\p{L}\p{N}]/gu)) {
            if (position >= before) {
                if (!shown) {
                    range.setStart(node, match.index);
                }
                shown += match[0];
                if (shown.length >= part.length) {
                    // with the characters after it, e.g. the end of a sentence
                    const rest = /^[^\p{L}\p{N}\n]*/u.exec(node.data.slice(match.index + match[0].length))![0];
                    range.setEnd(node, match.index + match[0].length + rest.length);
                    return shown === part ? range : null;
                }
            }
            position += match[0].length;
        }
    }
    return null;
}

/**
 * the letters and digits of a source as the editor shows it - a link by its text, an entry of a list without its number
 * (see `renderMarkdownToHtml` of editor)
 */
function toLetter(source: string): string {
    return source.replace(/^\s*\d{1,9}\.[ \t]+/gm, "").replace(/\[(.+?)\]\((.+?)\)/g, "$1").replace(/[^\p{L}\p{N}]/gu, "");
}
