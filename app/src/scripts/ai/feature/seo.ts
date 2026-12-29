import type { Page, Post, ResourceUUID, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { toEditorHtml } from "@src/scripts/editor/editor.js";
import { htmlToPlain } from "@src/scripts/shared/convert.js";

import { structured } from "../service.js";

/** the lengths search engines show - the answer is held to them */
export const metaTitleLength = 60;
export const metaDescriptionLength = 155;

/** the content handed to the ai is cut to this many characters - enough for the meta data of a page */
const contentLength = 12000;

export interface SeoSuggestion {
    meta_title: string;
    meta_description: string;
    /** further advice, e.g. a missing heading - for the person, not written anywhere */
    hint: string[];
}

const schema = {
    type: "object",
    properties: {
        // no maxLength: a model that writes a few characters too many is shortened below instead of asked again
        meta_title: { type: "string" },
        meta_description: { type: "string" },
        hint: { type: "array", items: { type: "string" } }
    },
    required: ["meta_title", "meta_description", "hint"],
    additionalProperties: false
};

/** the language of the backend content: the first available language of the website */
export function getDefaultLocale(): string {
    return core.cache.core.get<Setting>("setting")?.core.language.available?.[0]?.locale ?? "de";
}

/** a text shortened at a word, for an answer that came out longer than asked */
function shorten(text: string, length: number): string {
    const trimmed = text.trim();
    if (trimmed.length <= length) {
        return trimmed;
    }
    const cut = trimmed.slice(0, length - 1);
    const space = cut.lastIndexOf(" ");
    return `${(space > length * 0.6 ? cut.slice(0, space) : cut).trim()}…`;
}

/**
 * suggests the meta title and the meta description of a page or a post from what it holds - a suggestion only, the
 * caller shows it and the person saves it
 */
export async function suggestSeo(
    resource: "page" | "post",
    uuid: ResourceUUID,
    option: {
        created_by?: ResourceUUID | null;
        /** the language to write for, from the content in that language - the first language of the website by default */
        locale?: string;
        signal?: AbortSignal;
    } = {}
): Promise<SeoSuggestion> {
    const locale = option.locale ?? getDefaultLocale();
    // the item as the website shows it in that language - a term without a translation is in the default language
    const item = (core.cache.core.get<Page | Post>(resource, locale) ?? []).find(entry => entry.uuid === uuid);
    if (!item) {
        throw `${resource} with uuid ${uuid} not found`;
    }
    const html = await toEditorHtml(item.content).catch(() => null);
    const text = html ? htmlToPlain(html).replace(/\n{3,}/g, "\n\n").trim() : "";
    const prompt = [
        `Write the meta title (at most ${metaTitleLength} characters) and the meta description (at most ${metaDescriptionLength} characters) for this ${resource === "page" ? "web page" : "blog post"}.`,
        "The title names the topic first and makes people want to click. The description sums up what the reader gets and ends with a reason to read on. No quotation marks, no keyword stuffing, nothing the content does not say.",
        "In hint, give up to three short pieces of advice to improve the page for search engines - leave the list empty if there is nothing to improve.",
        "",
        `Title: ${item.title ?? ""}`,
        `Address: /${item.slug ?? ""}`,
        `Current meta title: ${item.meta_title || "(none)"}`,
        `Current meta description: ${item.meta_description || "(none)"}`,
        "",
        "Content:",
        text ? text.slice(0, contentLength) : "(no text content)"
    ].join("\n");
    const result = await structured<SeoSuggestion>(prompt, schema, {
        purpose: "seo",
        locale,
        schema_name: "seo",
        ...(option.signal ? { signal: option.signal } : {}),
        ...(option.created_by ? { created_by: option.created_by } : {})
    });
    return {
        meta_title: shorten(result.meta_title, metaTitleLength),
        meta_description: shorten(result.meta_description, metaDescriptionLength),
        hint: Array.isArray(result.hint) ? result.hint.filter(item => typeof item === "string" && item.trim()).slice(0, 3) : []
    };
}
