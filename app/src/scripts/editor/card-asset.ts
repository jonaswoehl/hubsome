import crypto from "node:crypto";

import type { EditorCardDefinition, EditorContentAsset } from "@src/types/index.js";

import { minifyAssetCSS, minifyAssetJS } from "@src/scripts/shared/minify.js";
import { getNonceAttribute } from "@src/scripts/shared/csp.js";
import { getEditorCardDefinition, getEditorClassPrefix, isEditorCardStyleActive } from "./editor-card.js";

/**
 * the styles and scripts of the cards of the editor (`style`, `script` of a definition), those of hubsome and of
 * extensions alike: a page gets the ones of the cards it shows, once for each type. a card leaves a mark in its html
 * (`toEditorCardMark`), so a card counts wherever it is shown - in the content, a description, a partial - and not
 * where it is not, e.g. in a block that is not rendered.
 *
 * the mark of a template (the content of a page, a post, a partial) is a comment of handlebars, which no output holds.
 * the engine turns it into the helper `editorCardAsset` (`withEditorCardHelper`), which leaves the mark of html while a
 * page is rendered. the html of a description is a value a template puts in as it is, so its mark is one of html from
 * the start. the marks of html are taken out of every page before it is sent, and what the api answers has none
 * (`withoutEditorCardMarkData`).
 *
 * the css and js the cards of a description give for their data (`render`) come to the page the same way, by a mark
 * that holds them (`toEditorContentMark`) - so a theme only puts the html in. whoever shows the html elsewhere takes
 * the complete css and js beside it (`getCompleteAsset`): `css` and `js` of a page, `<x>_css` and `<x>_js` of a description
 */

/** the places of the styles and the scripts of the cards in a page - the head is made before the page is rendered */
export const editorCardStylePlace = "<!-- hubsome:editor-card-asset-style -->";
export const editorCardScriptPlace = "<!-- hubsome:editor-card-asset-script -->";

/** the mark in rendered html, and in the html of a description */
const markPattern = /<!-- hubsome:editor-card-asset ([a-zA-Z0-9_/-]+)( style)? -->/g;

/** the mark in a template */
const markTemplatePattern = /\{\{!-- hubsome:editor-card-asset ([a-zA-Z0-9_/-]+)( style)? --\}\}/g;

/** the mark with the css and js of a description: its signature and both as json, in base64url */
const markContentPattern = /<!-- hubsome:editor-content-asset ([\w-]+)\.([\w-]+) -->/g;

/**
 * signs the marks with js: its script gets the nonce of the page, so html that was only written to look like a mark
 * must not bring one. made anew with each start, as the html is
 */
const markContentKey = crypto.randomBytes(32);

/** the helper the mark of a template becomes, see `withEditorCardHelper` */
export const editorCardHelperName = "editorCardAsset";

/** `ready` once the script is minified */
type Asset = { css: string | null; js: string | null; ready: Promise<void> };

/** the styles and scripts made so far, minified - by the definition of the card, which is a new one after a boot */
const cache = new WeakMap<EditorCardDefinition, Asset & { prefix: string }>();

function toHtmlMark(type: string, styleOnly: boolean): string {
    return `<!-- hubsome:editor-card-asset ${type}${styleOnly ? " style" : ""} -->`;
}

/**
 * the mark of a card in its html - empty for one without styles and scripts. `target`: whether the html is a template
 * or put into a page as it is. `script` false for a card that works without the script of its type
 */
export function toEditorCardMark(definition: EditorCardDefinition, target: "template" | "html", script: boolean = true): string {
    if (!definition.style && !definition.script && !definition.include?.length) {
        return "";
    }
    return target === "html" ? toHtmlMark(definition.type, !script) : `{{!-- hubsome:editor-card-asset ${definition.type}${script ? "" : " style"} --}}`;
}

/**
 * the source of a template with the marks of its cards as a helper, so a block that is not rendered counts for nothing
 */
export function withEditorCardHelper(source: string): string {
    return source.includes("{{!-- hubsome:editor-card-asset ")
        ? source.replace(markTemplatePattern, (_mark, type: string, styleOnly?: string) => `{{{${editorCardHelperName} "${type}"${styleOnly ? " true" : ""}}}}`)
        : source;
}

/**
 * the helper: the mark of html while a page is rendered (`data.engine.document`), which takes it out again - nothing in
 * any other output
 */
export function editorCardHelper(type: string, ...argument: unknown[]): string {
    const options = argument.at(-1) as { data?: { engine?: { document?: boolean } } } | undefined;
    return options?.data?.engine?.document ? toHtmlMark(type, argument[0] === true) : "";
}

function signContent(value: string): string {
    return crypto.createHmac("sha256", markContentKey).update(value).digest("base64url");
}

function toContentValue(css: string | null, js: string | null): string {
    return Buffer.from(JSON.stringify({ css, js })).toString("base64url");
}

/**
 * what names the elements of a mark, so the client runtime keeps one of each
 */
function toContentAttribute(value: string): string {
    return `data-core-type="content" data-content="${crypto.createHash("sha256").update(value).digest("hex").slice(0, 16)}"`;
}

/**
 * the element the mark with this js becomes, for a page without the place for the scripts of the cards - named the same, so
 * an async block that brings it once more does not run it again
 */
export function toEditorContentScript(js: string): string {
    return `<script${getNonceAttribute()} type="module" ${toContentAttribute(toContentValue(null, js))}>${guardScript(js)}</script>`;
}

/**
 * the mark with the css and js the cards of a description give for their data - empty without
 */
export function toEditorContentMark(css: string | null, js: string | null): string {
    if (!css && !js) {
        return "";
    }
    const value = toContentValue(css, js);
    return `<!-- hubsome:editor-content-asset ${signContent(value)}.${value} -->`;
}

/**
 * the css and js of a mark - without the js, if the mark is not one of this instance
 */
function readContentMark(signature: string, value: string): { css: string | null; js: string | null } {
    try {
        const { css, js } = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
        return {
            css: typeof css === "string" ? css : null,
            js: typeof js === "string" && signature === signContent(value) ? js : null
        };
    } catch {
        return { css: null, js: null };
    }
}

/**
 * some html or a template without the marks of its cards
 */
export function withoutEditorCardMark(html: string): string {
    return html.includes("hubsome")
        ? html.replace(markPattern, "").replace(markTemplatePattern, "").replace(markContentPattern, "")
        : html;
}

/**
 * the html of what is no page (a mail, a pdf) without the marks of its cards - the css of a description in its place
 */
export function toEditorCardDocument(html: string): string {
    return withoutEditorCardMark(html.replace(markContentPattern, (_mark, signature: string, value: string) => {
        const { css } = readContentMark(signature, value);
        return css ? `<style>${guardStyle(css)}</style>` : "";
    }));
}

/**
 * css that holds nothing that ends its element
 */
function guardStyle(css: string): string {
    return css.replace(/<\/(?=style)/gi, "<\\/");
}

/**
 * js that holds nothing that ends its element
 */
export function guardScript(js: string): string {
    return js.replace(/<\/(?=script)/gi, "<\\/");
}

/**
 * the style and the script of a card. a script is minified in the background, given as it is until then
 */
function getAsset(definition: EditorCardDefinition): Asset {
    const prefix = getEditorClassPrefix();
    const known = cache.get(definition);
    if (known?.prefix === prefix) {
        return known;
    }
    const context = { prefix, className: (name: string) => `${prefix}${name}` };
    const read = (property: "style" | "script"): string | null => {
        try {
            const source = definition[property];
            const value = typeof source === "function" ? source(context) : source;
            return typeof value === "string" && value.trim() ? value : null;
        } catch (error) {
            // one card that fails leaves out its own, not the others
            console.error(`[scripts/editor/card-asset] the ${property} of the card ${definition.type} can not be made`, error);
            return null;
        }
    };
    const asset = { prefix, css: read("style"), js: read("script"), ready: Promise.resolve() };
    cache.set(definition, asset);
    if (asset.css) {
        try {
            asset.css = minifyAssetCSS(asset.css, `${definition.type}.css`);
        } catch (error) {
            console.error(`[scripts/editor/card-asset] the style of the card ${definition.type} can not be minified`, error);
        }
        asset.css = guardStyle(asset.css);
    }
    if (asset.js) {
        asset.js = guardScript(asset.js);
        asset.ready = minifyAssetJS(asset.js).then(
            js => { asset.js = guardScript(js); },
            error => console.error(`[scripts/editor/card-asset] the script of the card ${definition.type} can not be minified`, error)
        );
    }
    return asset;
}

/**
 * the cards that are marked in some html, each once and with whether one of them needs the script - the ones a card
 * includes before it
 */
function getMarked(html: string): Map<EditorCardDefinition, boolean> {
    const found = new Map<EditorCardDefinition, boolean>();
    const visited = new Set<string>();
    function add(type: string, script: boolean): void {
        const key = `${type} ${script}`;
        const definition = visited.has(key) ? null : getEditorCardDefinition(type);
        visited.add(key);
        if (!definition) {
            return;
        }
        definition.include?.forEach(item => add(item, script));
        found.set(definition, script || found.get(definition) === true);
    }
    for (const pattern of [markPattern, markTemplatePattern]) {
        for (const [, type, styleOnly] of html.matchAll(pattern)) {
            add(type!, !styleOnly);
        }
    }
    return found;
}

/**
 * the elements with the styles and the scripts some html needs - those of the types of its cards, then those of its
 * descriptions. named, so the client runtime keeps one of each
 */
function getElement(html: string): { style: string; script: string } {
    const css: string[] = [];
    const js: string[] = [];
    function add(name: string, asset: { css: string | null; js: string | null }): void {
        if (asset.css) {
            css.push(`<style ${name}>${asset.css}</style>`);
        }
        if (asset.js) {
            js.push(`<script${getNonceAttribute()} type="module" ${name}>${asset.js}</script>`);
        }
    }
    const style = isEditorCardStyleActive();
    for (const [definition, script] of getMarked(html)) {
        const asset = getAsset(definition);
        add(`data-core-type="card" data-card="${definition.type}"`, { css: style ? asset.css : null, js: script ? asset.js : null });
    }
    const content = new Map(Array.from(html.matchAll(markContentPattern), ([, signature, value]) => [value!, signature!]));
    for (const [value, signature] of content) {
        const asset = readContentMark(signature, value);
        add(toContentAttribute(value), {
            css: asset.css && guardStyle(asset.css),
            js: asset.js && guardScript(asset.js)
        });
    }
    return {
        style: css.join("\r\n"),
        script: js.join("\r\n")
    };
}

/**
 * a rendered page with the styles of its cards in the head and their scripts at the end, without the marks - html
 * without the places of them (a part of a page, a view of the backend) only loses the marks
 */
export function withEditorCardAsset(html: string): string {
    const element = getElement(html);
    return withoutHtmlMark(html)
        .replace(new RegExp(`${editorCardStylePlace}(\\r?\\n)?`), (_place, end = "") => element.style ? `${element.style}${end}` : "")
        .replace(new RegExp(`${editorCardScriptPlace}(\\r?\\n)?`), (_place, end = "") => element.script ? `${element.script}${end}` : "");
}

/**
 * a part of a page that is sent after it (an async block) with the styles and scripts of its cards in front - the
 * client runtime takes over the ones the page does not have yet
 */
export function withEditorCardAssetPart(html: string): string {
    const { style, script } = getElement(html);
    return `${style}${script}${withoutHtmlMark(html)}`;
}

/**
 * html without the marks of html - a page may show the mark of a template as text, e.g. the documentation of hubsome
 */
function withoutHtmlMark(html: string): string {
    return html.replace(markPattern, "").replace(markContentPattern, "");
}

/** a script that loads others with `import … from`, which stands at the top of a module only */
const importPattern = /(^|[;\n])\s*import\s*["'{*\w]/;

/**
 * the scripts of the types of cards as one - each in a block of its own, as their names may be the same
 */
function joinScript(script: string[]): string {
    const imports = script.filter(item => importPattern.test(item));
    return [...imports, ...script.filter(item => !imports.includes(item)).map(item => `{\n${item}\n}`)].join("\n");
}

/**
 * everything a content needs to be shown on its own: the styles and scripts of the types of the cards in its html, once
 * for each, and after them its own css and js, which may change them
 */
export async function getCompleteAsset(html: string | null, own: EditorContentAsset): Promise<EditorContentAsset> {
    const css: string[] = [];
    const js: string[] = [];
    const style = isEditorCardStyleActive();
    for (const [definition, script] of getMarked(html ?? "")) {
        const asset = getAsset(definition);
        await asset.ready;
        if (style && asset.css) {
            css.push(asset.css);
        }
        if (script && asset.js) {
            js.push(asset.js);
        }
    }
    const join = (card: string, value: string | null): string | null => [card, value].filter(Boolean).join("\n") || null;
    const cardCss = css.join("\n");
    const cardJs = joinScript(js);
    return {
        css: join(cardCss, own.css),
        js: join(cardJs, own.js),
        // stays null where the own one can not be minified
        css_minified: own.css && !own.css_minified ? null : join(cardCss, own.css_minified),
        js_minified: own.js && !own.js_minified ? null : join(cardJs, own.js_minified)
    };
}

/**
 * a copy of some data with every text changed by `text`, and every object by `object`. the data itself - it may be the
 * one of the cache - stays as it is, and is given back where nothing changes
 */
function mapData(value: unknown, text: (value: string) => string, object: (item: Record<string, unknown>) => Record<string, unknown>): unknown {
    if (typeof value === "string") {
        return text(value);
    }
    // a date, a buffer
    if (typeof value !== "object" || value === null || "toJSON" in value) {
        return value;
    }
    if (Array.isArray(value)) {
        const list = value.map(item => mapData(item, text, object));
        return list.some((item, index) => item !== value[index]) ? list : value;
    }
    const item = object(value as Record<string, unknown>);
    const change: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(item)) {
        const mapped = mapData(entry, text, object);
        if (mapped !== entry) {
            change[key] = mapped;
        }
    }
    return Object.keys(change).length > 0 ? { ...item, ...change } : item;
}

/**
 * data without what only the website needs: the marks of the cards in the html and `_inject` - for what leaves hubsome,
 * e.g. an answer of the api
 */
export function withoutEditorCardMarkData<T>(data: T): T {
    return mapData(data, withoutEditorCardMark, item => {
        if (!("_inject" in item)) {
            return item;
        }
        const { _inject, ...rest } = item;
        return rest;
    }) as T;
}

/**
 * data that is read and not shown (an answer of the mcp): without the styles and scripts of the types of cards - a page
 * has its own css and js, a description its html only
 */
export function withoutEditorCardAssetData<T>(data: T): T {
    return mapData(data, withoutEditorCardMark, item => {
        const { _inject, ...rest } = item;
        const field = Array.isArray(item.field) ? item.field as { code?: string }[] : [];
        const derived = Object.keys(item).filter(key => {
            const name = /^(.+)_(?:css|js)$/.exec(key)?.[1];
            // not a field of the item that has the name by chance
            return name && `${name}_html` in item && name in item && !field.some(entry => entry.code === key);
        });
        if (!_inject && derived.length === 0) {
            return item;
        }
        derived.forEach(key => delete rest[key]);
        return { ...rest, ...(_inject as EditorContentAsset | undefined) };
    }) as T;
}
