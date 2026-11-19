import type { EditorContent } from "@src/types/index.js";

import { AsyncLocalStorage } from "node:async_hooks";
import sanitizeHtmlLibrary from "sanitize-html";

/**
 * what is written by someone who is not trusted with markup of their own - a member (member api, the listeners of an
 * extension that acts as the member) or an api key without admin rights. their content is shown on the same origin
 * as the backend, so a script in it would run in the session of an administrator who opens it
 *
 * the entry points mark the request (`runUntrusted`), the places that store blocks of the editor clean them
 * (`sanitizeEditorWrite`): html is cleaned, code (js, css) refused. markdown is cleaned when it becomes html, for
 * everyone - see scripts/shared/convert.ts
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
 * the blocks to store - cleaned for a writer that is not trusted (see above), as they are for everyone else
 */
export function sanitizeEditorWrite<T extends EditorContent[] | null | undefined>(content: T): T {
    if (!isUntrusted() || !Array.isArray(content)) {
        return content;
    }
    return content.map(function (item) {
        switch (item.type) {
            case "js":
            case "css":
                throw `a block of type ${item.type} can only be written by an administrator`;
            case "html": {
                const { render_template: _template, ...block } = item;
                return { ...block, data: typeof item.data === "string" ? sanitizeHtml(item.data) : null };
            }
            default: {
                // a template of its own is rendered on the server
                const { render_template: _template, ...block } = item;
                return block;
            }
        }
    }) as T;
}
