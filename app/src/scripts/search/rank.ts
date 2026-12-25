import escapeHtml from "escape-html";
import { escapeRegExp, validSearchCharacter } from "@src/scripts/shared/regex.js";

/**
 * finds and ranks items by a query, for the search of the website. an item is found when every word of
 * the query is somewhere in it: a hit in the title counts more than one in the text, a whole word more than a part of
 * one, the words next to each other more than spread out. case, accents and the spelling of umlauts do not matter
 */
export interface RankProperty {
    /** the text - html and the expressions of a template are taken out */
    value: unknown;
    /** how much a hit counts, e.g. 10 for a title and 1 for the content */
    weight: number;
}

/**
 * what is searched and compared: lower case, no accents, `ß` as `ss` and an umlaut like its spelling with `e`
 */
export function fold(text: string): string {
    return text
        .toLowerCase()
        .replace(/ä/g, "ae")
        .replace(/ö/g, "oe")
        .replace(/ü/g, "ue")
        .replace(/ß/g, "ss")
        .normalize("NFD")
        .replace(/\p{M}+/gu, "");
}

const entity: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };

/**
 * html as the text a reader sees, on one line
 */
export function toPlainText(value: unknown): string {
    if (typeof value !== "string") {
        return "";
    }
    return value
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/\{\{[\s\S]*?\}\}\}?/g, " ")
        .replace(/<\/?(?:p|div|br|li|ul|ol|h[1-6]|tr|td|th|section|article|table|blockquote)\b[^>]*>/gi, " ")
        .replace(/<[^>]*>/g, "")
        .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
            if (code.startsWith("#")) {
                const number = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
                return Number.isFinite(number) && number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
            }
            return entity[code.toLowerCase()] ?? match;
        })
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * the words of a query, each once
 */
export function getTerms(query: string): string[] {
    return [...new Set(fold(query).split(/[\s,;:!?"'()/\\]+/).filter(Boolean))];
}

/**
 * how often and how well a word is in a text: a whole word counts 3, the start of one 2, a part 1 - and less each time
 */
function scoreTerm(text: string, term: string): number {
    let score = 0;
    let count = 0;
    let index = text.indexOf(term);
    while (index !== -1 && count < 10) {
        const start = index === 0 || !validSearchCharacter.test(text[index - 1]!);
        const next = text[index + term.length];
        const end = next === undefined || !validSearchCharacter.test(next);
        score += (start && end ? 3 : start ? 2 : 1) / (count + 1);
        count++;
        index = text.indexOf(term, index + term.length);
    }
    return score;
}

/**
 * how well an item fits the words - 0 when one of them is missing
 */
export function scoreItem(property: { text: string; weight: number }[], terms: string[]): number {
    let score = 0;
    for (const term of terms) {
        const best = property.reduce((sum, item) => sum + scoreTerm(item.text, term) * item.weight, 0);
        if (best === 0) {
            return 0;
        }
        score += best;
    }
    if (terms.length > 1) {
        const phrase = terms.join(" ");
        for (const item of property) {
            if (item.text.includes(phrase)) {
                score += 3 * terms.length * item.weight;
            }
        }
    }
    // the query is all of the title
    if (property.some(item => item.weight > 1 && item.text === terms.join(" "))) {
        score *= 2;
    }
    return score;
}

/** the texts of an item - kept, as the same item is searched with every key a visitor types */
const textCache = new WeakMap<object, Map<string, string>>();

function getText(item: object, key: string, value: unknown): string {
    let texts = textCache.get(item);
    if (!texts) {
        texts = new Map();
        textCache.set(item, texts);
    }
    let text = texts.get(key);
    if (text === undefined) {
        text = fold(toPlainText(value));
        texts.set(key, text);
    }
    return text;
}

/**
 * the items that fit the query, the best first - equal ones in the order they came in
 */
export function rankItems<T extends object>(items: T[], query: string, getProperty: (item: T) => Record<string, RankProperty>): { item: T; score: number }[] {
    const terms = getTerms(query);
    if (terms.length === 0) {
        return [];
    }
    return items
        .map(item => ({
            item,
            score: scoreItem(Object.entries(getProperty(item)).map(([key, { value, weight }]) => ({ text: getText(item, key, value), weight })), terms)
        }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score);
}

/**
 * the pattern of a word in the text as it is written - an umlaut is found by its spelling with `e` and the other way round
 */
function toPattern(term: string): string {
    return escapeRegExp(term)
        .replace(/ae/g, "(?:ae|ä)")
        .replace(/oe/g, "(?:oe|ö)")
        .replace(/ue/g, "(?:ue|ü)")
        .replace(/ss/g, "(?:ss|ß)")
        .replace(/(?<!\()(?<!\|)a(?!e)/g, "[aàáâãå]")
        .replace(/(?<!\()(?<!\|)(?<!a)(?<!o)(?<!u)e/g, "[eèéêë]");
}

/**
 * the words of the query marked with `<mark>` in a text, which is escaped - safe to be shown as html
 */
export function highlight(text: string, query: string): string {
    const terms = getTerms(query).sort((a, b) => b.length - a.length);
    if (terms.length === 0) {
        return escapeHtml(text);
    }
    const pattern = new RegExp(`(${terms.map(toPattern).join("|")})`, "giu");
    return text.split(pattern).map((part, index) => (index % 2 === 1 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part))).join("");
}

/**
 * the part of a text around the first hit, as html with the words marked - `length` characters at most, see
 * `config.search.excerpt_length`
 */
export function getExcerpt(value: unknown, query: string, length: number): string {
    const text = toPlainText(value);
    const terms = getTerms(query);
    const first = terms.length > 0 ? text.search(new RegExp(terms.map(toPattern).join("|"), "iu")) : -1;
    let start = Math.max(0, (first === -1 ? 0 : first) - Math.floor(length / 3));
    let end = Math.min(text.length, start + length);
    // whole words only
    if (start > 0) {
        start = text.indexOf(" ", start) + 1 || start;
    }
    if (end < text.length) {
        const space = text.lastIndexOf(" ", end);
        end = space > start ? space : end;
    }
    return `${start > 0 ? "… " : ""}${highlight(text.slice(start, end), query)}${end < text.length ? " …" : ""}`;
}
