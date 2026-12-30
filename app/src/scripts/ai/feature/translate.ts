import type { Country, Locale, ResourceUUID, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { initialize } from "@src/scripts/helper/localize.js";
import { getEditorCardText, setEditorCardText, type EditorCardText } from "@src/scripts/editor/editor-card.js";

import { structured } from "../service.js";

/** the texts translated in one call - a batch keeps the answer small enough for local models */
const batchCount = 25;
const batchLength = 6000;

/** a single text longer than this is left to a person */
const textLength = 8000;

export interface TranslationSuggestion {
    uuid: ResourceUUID;
    locale: string;
    value: string;
}

type LocaleTerm = Locale & Record<string, unknown>;

type EditorCard = { type?: string; data?: string | null } & Record<string, unknown>;

/** what is translated of a term: its value as a whole, or the texts of the cards of the editor it holds */
type Unit =
    | { term: LocaleTerm; kind: "text"; text: string }
    | { term: LocaleTerm; kind: "card"; card: EditorCard[]; text: Map<number, EditorCardText[]> };

const schema = {
    type: "object",
    properties: {
        translation: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    id: { type: "string" },
                    text: { type: "string" }
                },
                required: ["id", "text"],
                additionalProperties: false
            }
        }
    },
    required: ["translation"],
    additionalProperties: false
};

/**
 * what there is to translate of a value - null for a value that is neither text nor the cards of the editor (other
 * json, e.g. a configuration) or that is too long
 */
function toUnit(term: LocaleTerm, value: string): Unit | null {
    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }
    if (/^[[{]/.test(trimmed)) {
        let parsed: unknown;
        try {
            parsed = JSON.parse(trimmed);
        } catch {
            return trimmed.length > textLength ? null : { term, kind: "text", text: value };
        }
        if (!Array.isArray(parsed) || !parsed.every(item => item && typeof item === "object" && typeof (item as EditorCard).type === "string")) {
            return null;
        }
        const card = parsed as EditorCard[];
        // the texts of each card - its data as a whole, or the values of its fields for people (see `editor-card`)
        const text = new Map<number, EditorCardText[]>();
        card.forEach(function (item, position) {
            const cardText = getEditorCardText(item);
            if (cardText.length > 0) {
                text.set(position, cardText);
            }
        });
        if (text.size === 0 || [...text.values()].some(cardText => cardText.some(entry => entry.text.length > textLength))) {
            return null;
        }
        return { term, kind: "card", card, text };
    }
    return trimmed.length > textLength ? null : { term, kind: "text", text: value };
}

export function getLanguages(): { source: Country; target: Country[] } {
    const available = (core.cache.core.get<Setting>("setting")?.core.language.available ?? []) as Country[];
    const source = available.at(0);
    if (!source || available.length < 2) {
        throw "there is only one language - add more in the system settings to translate";
    }
    return { source, target: available.slice(1) };
}

/** the terms of a group that have a value in the source language but none in the target language */
export function getMissingTerms(
    source: Country,
    target: Country,
    filter?: { resource: string | null; resource_uuid: ResourceUUID | null }
): LocaleTerm[] {
    return ((core.cache.core.get<Locale>("locale") ?? []) as LocaleTerm[]).filter(function (item) {
        if (filter && ((item.resource ?? null) !== filter.resource || (item.resource_uuid ?? null) !== filter.resource_uuid)) {
            return false;
        }
        const value = item[source.locale];
        const translated = item[target.locale];
        return typeof value === "string" && Boolean(value.trim()) && !(typeof translated === "string" && translated.trim());
    });
}

/**
 * translates terms from the source into the target language: plain texts as a whole, the cards of the editor text by
 * text with their structure kept. a value that is neither is left out and counted as skipped
 */
export async function translateTerms(
    term: LocaleTerm[],
    source: Country,
    target: Country,
    option: { created_by?: ResourceUUID | null; signal?: AbortSignal } = {}
): Promise<{ suggestion: TranslationSuggestion[]; skipped: number }> {
    const unit: Unit[] = [];
    let skipped = 0;
    for (const item of term) {
        const built = toUnit(item, String(item[source.locale] ?? ""));
        if (built) {
            unit.push(built);
        } else {
            skipped++;
        }
    }
    // every text with an id that leads back to its unit (and its card)
    const text: { id: string; text: string }[] = [];
    unit.forEach(function (item, position) {
        if (item.kind === "text") {
            text.push({ id: `${position}`, text: item.text });
        } else {
            for (const [index, cardText] of item.text) {
                cardText.forEach((entry, slot) => text.push({ id: `${position}.${index}.${slot}`, text: entry.text }));
            }
        }
    });
    const translated = new Map<string, string>();
    for (let start = 0; start < text.length;) {
        const batch: typeof text = [];
        let length = 0;
        while (start < text.length && batch.length < batchCount && (batch.length === 0 || length + (text[start]?.text.length ?? 0) <= batchLength)) {
            const next = text[start] as { id: string; text: string };
            batch.push(next);
            length += next.text.length;
            start++;
        }
        const prompt = [
            `Translate every text from ${source.language} (${source.locale}) into ${target.language} (${target.locale}).`,
            "These are texts of a website: keep the meaning, the tone and the length. Keep placeholders in curly braces (e.g. {name}), handlebars expressions ({{…}}), html tags and their attributes, html entities (e.g. &lt; &gt; &amp; &nbsp;), markdown, urls, line breaks and the spaces at the start and the end of a text exactly as they are - never turn an entity into its character. Do not translate names of brands or products.",
            "Answer with one entry per text, with the same id.",
            "",
            JSON.stringify(batch)
        ].join("\n");
        const result = await structured<{ translation: { id: string; text: string }[] }>(prompt, schema, {
            purpose: "translate",
            schema_name: "translation",
            ...(option.signal ? { signal: option.signal } : {}),
            ...(option.created_by ? { created_by: option.created_by } : {})
        });
        for (const entry of result.translation ?? []) {
            if (typeof entry?.id === "string" && typeof entry.text === "string" && entry.text.trim()) {
                translated.set(entry.id, entry.text);
            }
        }
    }
    const suggestion: TranslationSuggestion[] = [];
    unit.forEach(function (item, position) {
        if (item.kind === "text") {
            const value = translated.get(`${position}`);
            if (value) {
                suggestion.push({ uuid: item.term.uuid, locale: target.locale, value });
            }
            return;
        }
        // only if every text of the cards came back - half a translation would hide the missing half
        const complete = [...item.text].every(([index, cardText]) => (
            cardText.every((_entry, slot) => translated.has(`${position}.${index}.${slot}`))
        ));
        if (!complete) {
            skipped++;
            return;
        }
        const card = item.card.map((entry, index) => {
            const cardText = item.text.get(index);
            return cardText
                ? setEditorCardText(entry, cardText.map((_entry, slot) => translated.get(`${position}.${index}.${slot}`) as string))
                : entry;
        });
        suggestion.push({ uuid: item.term.uuid, locale: target.locale, value: JSON.stringify(card) });
    });
    return { suggestion, skipped };
}

/** the terms translated and saved in one task of the background job `translate` */
const taskSize = 20;

/**
 * the language of a locale to translate into - throws when it is not available
 */
export function getTargetLanguage(locale: string): { source: Country; target: Country } {
    const { source, target } = getLanguages();
    const language = target.find(item => item.locale === locale);
    if (!language) {
        throw `the language ${locale} is not available`;
    }
    return { source, target: language };
}

/**
 * the tasks of the background job `translate`: the terms without a translation, some of them each
 */
export function getTranslationTask(locale: string): ResourceUUID[][] {
    const { source, target } = getTargetLanguage(locale);
    const missing = getMissingTerms(source, target).map(item => item.uuid);
    const task: ResourceUUID[][] = [];
    for (let index = 0; index < missing.length; index += taskSize) {
        task.push(missing.slice(index, index + taskSize));
    }
    return task;
}

/**
 * translates the terms of a task and saves them - only those that still have no translation, before the ai is asked and
 * again before they are written: the background job may run for hours while somebody translates by hand. the caches
 * made of the terms are left to `refreshTranslation`
 */
export async function translateTask(
    term: ResourceUUID[],
    locale: string,
    option: { created_by?: ResourceUUID | null; signal?: AbortSignal }
): Promise<number> {
    const { source, target } = getTargetLanguage(locale);
    const uuid = new Set(term);
    const getOpen = () => getMissingTerms(source, target).filter(item => uuid.has(item.uuid));
    const { suggestion } = await translateTerms(getOpen(), source, target, option);
    const open = new Set(getOpen().map(item => item.uuid));
    let count = 0;
    for (const item of suggestion.filter(entry => open.has(entry.uuid))) {
        await database.locale.data.update(item);
        await core.cache.core.updateResource("locale", item.uuid);
        count++;
    }
    return count;
}

/**
 * brings what is made of the terms up to date with the ones `translateTask` wrote
 */
export async function refreshTranslation(): Promise<void> {
    await core.cache.core.buildLocaleCache();
    await core.cache.session.rebuild();
    await initialize();
}

/**
 * suggests the missing translations of the terms of a group - the interface (`resource` null) or the properties of a
 * record, as locale/edit and the translation tab of a record show them. a suggestion only - the caller puts it into
 * the fields and the person saves it
 */
export async function suggestTranslation(
    resource: string | null,
    resourceUuid: ResourceUUID | null,
    option: { created_by?: ResourceUUID | null } = {}
): Promise<{ suggestion: TranslationSuggestion[]; skipped: number }> {
    const { source, target } = getLanguages();
    const suggestion: TranslationSuggestion[] = [];
    let skipped = 0;
    for (const language of target) {
        const missing = getMissingTerms(source, language, { resource: resource ?? null, resource_uuid: resourceUuid ?? null });
        const result = await translateTerms(missing, source, language, option);
        suggestion.push(...result.suggestion);
        skipped += result.skipped;
    }
    return { suggestion, skipped };
}
