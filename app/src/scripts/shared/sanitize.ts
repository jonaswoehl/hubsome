import type { EditorContent } from "@src/types/index.js";

import { AsyncLocalStorage } from "node:async_hooks";
import sanitizeHtmlLibrary from "sanitize-html";

import { createEditorId, getEditorCardDefinition, getEditorDepthMax, mapEditorCardContent, normalizeEditorCardData, toEditorId } from "../editor/editor-card.js";

/**
 * what is written by someone who is not trusted with markup of their own - a member (member api, the listeners of an
 * extension that acts as the member) or an api key without admin rights. their content is shown on the same origin
 * as the backend, so a script in it would run in the session of an administrator who opens it
 *
 * the entry points mark the request (`runUntrusted`), the places that store blocks of the editor clean them
 * (`sanitizeEditorWrite`): html is cleaned, code (js, css) and templates (cards marked `trusted`) refused. markdown is
 * cleaned when it becomes html, for everyone
 */
const storage = new AsyncLocalStorage<boolean>();

export function runUntrusted<T>(callback: () => T): T {
    return storage.run(true, callback);
}

export function isUntrusted(): boolean {
    return storage.getStore() === true;
}

const option: sanitizeHtmlLibrary.IOptions = {
    allowedTags: [
        ...sanitizeHtmlLibrary.defaults.allowedTags,
        "img",
        "figure",
        "figcaption",
        "picture",
        "source",
        "video",
        "audio",
        "del",
        "ins",
        "sup",
        "sub",
        "details",
        "summary"
    ],
    allowedAttributes: {
        "*": ["class", "id", "title", "lang", "dir"],
        a: ["href", "name", "target", "rel"],
        img: ["src", "srcset", "alt", "width", "height", "loading"],
        source: ["src", "srcset", "type", "media"],
        video: ["src", "poster", "controls", "width", "height", "loop", "muted", "playsinline"],
        audio: ["src", "controls", "loop", "muted"],
        td: ["colspan", "rowspan"],
        th: ["colspan", "rowspan", "scope"],
        ol: ["start", "type"],
        code: ["class"]
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href", "src", "srcset", "poster"],
    allowProtocolRelative: false
};

/** 
 * html without scripts, event handlers, styles, frames or javascript: urls 
 */
export function sanitizeHtml(html: string): string {
    return sanitizeHtmlLibrary(html, option);
}

/**
 * the blocks to store - cleaned for a writer that is not trusted (see above), as they are for everyone else. the cards
 * within a card (its fields of type editor) are cleaned the same way, and refused deeper than the settings allow. every
 * card gets an id if it has none - or one another card of the content has already, e.g. a copy
 */
export function sanitizeEditorWrite<T extends EditorContent[] | null | undefined>(content: T): T {
    if (!Array.isArray(content)) {
        return content;
    }
    return sanitizeEditorLevel(content, 1, isUntrusted(), getEditorDepthMax(), new Set()) as T;
}

function sanitizeEditorLevel(content: EditorContent[], depth: number, untrusted: boolean, depthMax: number, used: Set<string>): EditorContent[] {
    return content.map(function (item) {
        const definition = item && typeof item === "object" ? getEditorCardDefinition(item.type) : null;
        let block = item;
        if (item && typeof item === "object" && !Array.isArray(item)) {
            const { id: written, ...rest } = item;
            const kept = toEditorId(written).id;
            const id = kept && !used.has(kept) ? kept : createEditorId();
            used.add(id);
            block = { id, ...rest };
        }
        // a card with fields keeps their values only, each of its type - for everyone, its render relies on it
        if (definition?.field) {
            const data = mapEditorCardContent(definition, normalizeEditorCardData(definition, item.data, depth), function (child) {
                if (depth + 1 > depthMax) {
                    throw `cards are nested deeper than ${depthMax} levels - the settings of the theme allow no more`;
                }
                return sanitizeEditorLevel(child, depth + 1, untrusted, depthMax, used);
            });
            block = { ...block, data };
        }
        if (!untrusted) {
            return block;
        }
        // a card that is not registered may be one of an extension that comes back - its render is unknown
        if (!definition) {
            throw `a block of type ${item?.type} is no card of the editor`;
        }
        // code, and templates rendered on the server (e.g. an embedded item)
        if (definition.trusted) {
            throw `a block of type ${item.type} can only be written by an administrator`;
        }
        // a template of its own is rendered on the server
        const { render_template: _template, ...rest } = block;
        switch (item.type) {
            // the content of a page or post is rendered as a template - a `{{` of such a writer is shown, not run
            case "html":
                return { ...rest, data: typeof item.data === "string" ? escapeTemplate(sanitizeHtml(item.data)) : null };
            case "markdown":
            case "markdown-wysiwyg":
                return { ...rest, data: typeof item.data === "string" ? escapeTemplate(item.data) : null };
            default:
                return rest;
        }
    });
}

/**
 * a `{` followed by another as an entity - the browser shows the brace it was, handlebars does not see an expression
 * in it. for text of a writer that is not trusted, which ends up in the content of a page (a template)
 */
export function escapeTemplate(value: string): string {
    return value.replace(/\{(?=\{)/g, "&#123;");
}
