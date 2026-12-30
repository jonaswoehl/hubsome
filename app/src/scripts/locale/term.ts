/**
 * the terms of a text to translate and their replacement - shared by the dictionary (which terms a record has,
 * see `dictionary.ts`) and the localizing of a record (see `localize.ts`), so both cut a text the same way.
 *
 * a text is cut into markup and text. markup is never translated:
 * - html tags and comments
 * - handlebars expressions, comments and raw blocks (`{{{{raw}}}} … {{{{/raw}}}}`)
 * - the content of elements that hold code instead of text: script, style, pre, code, svg, math
 * the exception are the attributes of a tag that hold text for people (`attributeText`, e.g. alt) - their value is a
 * text segment of its own, unless a handlebars expression is in it.
 * the rest are text segments. a segment is a term when it holds a letter - its whitespace trimmed and collapsed,
 * so the term does not depend on the indentation of the markup around it.
 *
 * a translation replaces a whole segment whose term it belongs to - never a part of one. a term "and" therefore only
 * replaces a segment that is "and", not the word inside a sentence, an attribute or a handlebars expression
 */

import type { Locale } from "@types";

export type TermSegment = {
    /** the source as it is */
    value: string;
    /** text to translate, or markup to keep */
    text: boolean;
    /** the text is the value of an attribute, between its quotes */
    attribute?: boolean;
};

const patternMarkup = [
    // a raw block of handlebars - its content is output as it is, so it is code (e.g. an example of a template)
    String.raw`\{\{\{\{\s*([\w-]+)[^}]*\}\}\}\}[\s\S]*?\{\{\{\{\/\s*\1\s*\}\}\}\}`,
    // a comment of handlebars, which may hold "}}"
    String.raw`\{\{!--[\s\S]*?--\}\}`,
    // handlebars expressions, also over several lines
    String.raw`\{\{\{[\s\S]*?\}\}\}`,
    String.raw`\{\{[\s\S]*?\}\}`,
    String.raw`<!--[\s\S]*?-->`,
    // elements that hold code instead of text, with their content
    String.raw`<(script|style|pre|code|svg|math)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\2\s*>`,
    // a tag - quoted attributes and handlebars expressions in it may hold ">"
    String.raw`<\/?[A-Za-z][^\s/>]*(?:"[^"]*"|'[^']*'|\{\{[\s\S]*?\}\}|[^'">])*>`,
    String.raw`<![^>]*>`
].join("|");

/** the attributes that hold text for people: shown, or read out by a screen reader */
const attributeText = new Set(["alt", "aria-description", "aria-label", "placeholder", "title"]);

// what a tag holds: a handlebars expression, or an attribute with a quoted value, which may hold expressions as well
const patternAttribute = [
    String.raw`\{\{\{[\s\S]*?\}\}\}`,
    String.raw`\{\{[\s\S]*?\}\}`,
    String.raw`([^\s"'<>/={}]+)(\s*=\s*)("(?:\{\{[\s\S]*?\}\}|[^"])*"|'(?:\{\{[\s\S]*?\}\}|[^'])*')`
].join("|");

const regexTag = /^<[A-Za-z]/;
const regexElementCode = /^<(?:script|style|pre|code|svg|math)\b/i;

const regexEntity = /&(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);/gi;
const regexLetter = /\p{L}/u;

/**
 * cuts markup into the values of its attributes that hold text for people and the rest - only a tag has any, an
 * element that holds code is left as a whole
 */
function segmentMarkup(source: string): TermSegment[] {
    if (!regexTag.test(source) || regexElementCode.test(source)) {
        return [{ value: source, text: false }];
    }
    const result: TermSegment[] = [];
    let position = 0;
    for (const match of source.matchAll(new RegExp(patternAttribute, "g"))) {
        const [, name, equal, quoted] = match;
        if (!name || !equal || !quoted || !attributeText.has(name.toLowerCase())) {
            continue;
        }
        const value = quoted.slice(1, -1);
        if (value === "" || value.includes("{{")) {
            continue;
        }
        const start = (match.index ?? 0) + name.length + equal.length + 1;
        result.push({ value: source.slice(position, start), text: false });
        result.push({ value, text: true, attribute: true });
        position = start + value.length;
    }
    result.push({ value: source.slice(position), text: false });
    return result;
}

/**
 * cuts a text into markup and text, in order - joined again they are the text
 */
export function segment(source: string): TermSegment[] {
    const result: TermSegment[] = [];
    if (!source) {
        return result;
    }
    const regex = new RegExp(patternMarkup, "gi");
    let position = 0;
    for (const match of source.matchAll(regex)) {
        const index = match.index ?? 0;
        if (index > position) {
            result.push({ value: source.slice(position, index), text: true });
        }
        result.push(...segmentMarkup(match[0]));
        position = index + match[0].length;
    }
    if (position < source.length) {
        result.push({ value: source.slice(position), text: true });
    }
    return result;
}

/**
 * the term of a segment of text - its whitespace trimmed and collapsed. null when it is no text to translate: only
 * whitespace, digits, punctuation or entities
 */
export function normalizeTerm(value: string | null | undefined): string | null {
    if (typeof value !== "string") {
        return null;
    }
    const term = value.replace(/\s+/g, " ").trim();
    if (!regexLetter.test(term.replace(regexEntity, ""))) {
        return null;
    }
    return term;
}

/**
 * the terms of a text, each once and in the order they appear
 */
export function extractTerms(source: string | null | undefined): string[] {
    if (typeof source !== "string" || source.trim() === "") {
        return [];
    }
    const terms = new Set<string>();
    for (const item of segment(source)) {
        if (!item.text) {
            continue;
        }
        const term = normalizeTerm(item.value);
        if (term) {
            terms.add(term);
        }
    }
    return [...terms];
}

/**
 * wether a property of a record holds html - the html of the content (`html`) or of the blocks of an editor field
 * (`<code>_html`). every other property is plain text, which the view escapes itself
 */
export function isHtmlProperty(property: string): boolean {
    return property === "html" || property.endsWith("_html");
}

/**
 * a translation made safe for the text of html: it replaces a segment of text, so it may not bring markup of its own.
 * "<" and ">" become entities, a "&" that starts no entity becomes "&amp;" - the entities of the translation stay as
 * they are. null for a translation with a handlebars expression: the html of a record is rendered as a template, a
 * translation could run a helper or a partial. its segment stays as it is
 */
export function escapeTranslation(value: string): string | null {
    if (/\{\{|\}\}/.test(value)) {
        return null;
    }
    return value
        .replace(/&(?!(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);)/gi, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

/**
 * replaces every segment of text whose term has a translation - by the whole segment, keeping the whitespace around
 * it. the keys of the translations are normalized like the terms, so a row written by an earlier version (with its
 * whitespace) still finds its segment. in html (`option.html`) the translation is escaped, see `escapeTranslation` -
 * in an attribute always, and its quotes as well, so it can not end the value
 */
export function replaceTerms(
    source: string,
    translation: Map<string, string>,
    option: { html?: boolean } = {}
): string {
    if (typeof source !== "string" || source === "" || translation.size === 0) {
        return source;
    }
    let result = "";
    for (const item of segment(source)) {
        if (!item.text) {
            result += item.value;
            continue;
        }
        const term = normalizeTerm(item.value);
        const found = term ? translation.get(term) : undefined;
        let value = found && (option.html || item.attribute) ? escapeTranslation(found.trim()) : found?.trim();
        if (value && item.attribute) {
            value = value.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
        }
        if (!value) {
            result += item.value;
            continue;
        }
        const leading = item.value.match(/^\s*/)?.[0] ?? "";
        const trailing = item.value.match(/\s*$/)?.[0] ?? "";
        result += leading + value + trailing;
    }
    return result;
}

/**
 * the translations of the rows of the dictionary that apply to a property of a record, by their term (normalized) -
 * a row bound to the property wins over one bound to no property. a row without a translation is left out, so its
 * segment stays as it is
 */
export function getTranslationOfProperty(
    localeResource: Locale[],
    property: string,
    localeDefault: string,
    targetLocale: string
): Map<string, string> {
    const translation = new Map<string, string>();
    const bound = new Set<string>();
    for (const localeItem of localeResource) {
        if (localeItem.resource_property && localeItem.resource_property !== property) {
            continue;
        }
        const term = normalizeTerm(localeItem[localeDefault as keyof Locale] as string | null);
        const value = localeItem[targetLocale as keyof Locale];
        if (!term || typeof value !== "string" || value.trim() === "") {
            continue;
        }
        const isBound = Boolean(localeItem.resource_property);
        if (translation.has(term) && (bound.has(term) || !isBound)) {
            continue;
        }
        translation.set(term, value);
        if (isBound) {
            bound.add(term);
        }
    }
    return translation;
}

/**
 * takes the row of a term out of the rows a record has in the dictionary (so it is kept, not cleaned up) - true when
 * there is one. the terms are compared normalized, so a row written by an earlier version with its whitespace is
 * kept with its translations. of several rows of the same term the one with the most translations is taken, the
 * others stay in the set and are removed
 */
export function takeExisting(
    localeExisting: Set<Locale>,
    property: string,
    term: string,
    localeDefault: string
): boolean {
    let found: Locale | null = null;
    let foundCount = -1;
    for (const item of localeExisting) {
        if (item.resource_property !== property || normalizeTerm(item[localeDefault as keyof Locale] as string | null) !== term) {
            continue;
        }
        const count = Object.entries(item).filter(([key, value]) => {
            return key !== localeDefault && /^[a-z]{2}(?:[-_][a-z]{2,4})?$/i.test(key) && typeof value === "string" && value.trim() !== "";
        }).length;
        if (count > foundCount) {
            found = item;
            foundCount = count;
        }
    }
    if (!found) {
        return false;
    }
    localeExisting.delete(found);
    return true;
}
