import type { DatabaseColumnDefinition, EditorContent } from "@types";

import { sanitizeEditorWrite } from "../shared/sanitize.js";
import { getCompleteAsset, toEditorContentMark } from "./card-asset.js";
import { editorCardHtml, toEditorId, getEditorCardDefinition, normalizeEditorCardData, walkEditorContent } from "./editor-card.js";

/**
 * a column of the blocks of the editor (`editor` of its definition, e.g. the description of an article): stored as
 * JSONB, served with their html as `<column>_html` - which is what gets translated - and the css and js of it as
 * `<column>_css` and `<column>_js`
 */

/**
 * the cards that make html - text, images, diagrams, separators, no css, js or templates (e.g. a description, a
 * field of type editor). one list, which the cards of extensions that make html are added to - see `editor-card`
 */
export { editorCardHtml };

/**
 * the blocks to store, from what is written: a list of blocks of the types the column takes, or html as one html
 * block. a block never keeps a template of its own - it would be rendered on the server, and an api key without
 * admin rights writes these columns as well
 */
export function toEditorContent(
    column: Record<string, DatabaseColumnDefinition>,
    name: string,
    value: unknown
): EditorContent[] | null {
    const card = column[name]?.editor?.card;
    if (!card) {
        throw `the column ${name} holds no blocks of the editor`;
    }
    return toEditorBlocks(value, card, name);
}

/** the blocks to store of a value written to a column or a field (`name`) that takes the cards `card` */
export function toEditorBlocks(
    value: unknown,
    card: EditorContent["type"][],
    name: string
): EditorContent[] | null {
    const parsed: unknown = typeof value === "string" && value.trim().startsWith("[") ? JSON.parse(value) : value;
    if (parsed === null || parsed === undefined || parsed === "") {
        return null;
    }
    if (typeof parsed === "string") {
        if (!card.includes("html")) {
            throw `the field ${name} is a list of blocks`;
        }
        return [{ type: "html", data: parsed }];
    }
    if (!Array.isArray(parsed)) {
        throw `the field ${name} is a list of blocks (or html)`;
    }
    const content: EditorContent[] = [];
    for (const item of parsed as EditorContent[]) {
        if (!item || !card.includes(item.type)) {
            throw `the field ${name} can not hold a block of type ${item?.type} - one of ${card.join(", ")}`;
        }
        // a card with fields keeps their values only, each of its type
        const definition = getEditorCardDefinition(item.type);
        const data = definition ? normalizeEditorCardData(definition, item.data) : (typeof item.data === "string" ? item.data : null);
        // nothing to show
        if (item.type !== "separator" && !data) {
            continue;
        }
        content.push({ ...toEditorId(item.id), type: item.type, data });
    }
    if (content.length === 0) {
        return null;
    }
    const sanitized = sanitizeEditorWrite(content);
    // the cards within cards are of the types the column takes as well - e.g. no template in a section of a description
    walkEditorContent(sanitized, function (item, depth) {
        if (depth > 1 && !card.includes(item.type)) {
            throw `the field ${name} can not hold a block of type ${item.type} - one of ${card.join(", ")}`;
        }
    });
    return sanitized;
}

/** 
 * the blocks as the query stores them in the JSONB column - see `toEditorContent` 
 */
export function toEditorColumnValue(
    column: Record<string, DatabaseColumnDefinition>,
    name: string,
    value: unknown
): string | null {
    const content = toEditorContent(column, name, value);
    return content ? JSON.stringify(content) : null;
}

/** 
 * the html, css and js of every field of type editor of a read item (`<code>_html`, `<code>_css`, `<code>_js`), with what
 * is not a list of blocks as none
 */
export async function extendEditorFields(
    item: Record<string, any>,
    field: { code: string; type: string }[]
): Promise<void> {
    for (const { code, type } of field) {
        if (type !== "editor") {
            continue;
        }
        if (!Array.isArray(item[code])) {
            item[code] = null;
        }
        Object.assign(item, await toEditorProperty(code, item[code], name => field.some(entry => entry.code === name)));
    }
}

/**
 * the blocks as they are shown: their html, and the css and js it needs - of the types of the cards, then what the
 * cards give for their data (`render`). the html alone is enough within a page of hubsome, which finds the rest by the
 * marks in it (see `editor/card-asset`)
 */
export async function toEditorOutput(content: EditorContent[] | null | undefined): Promise<{ html: string | null; css: string | null; js: string | null }> {
    if (!content || content.length === 0) {
        return { html: null, css: null, js: null };
    }
    // loaded when needed: the table definitions take the cards from here, and they load before the engine does
    const { compileEditorContent } = await import("../shared/convert.js");
    const own = await compileEditorContent(content, { asset: "html" });
    if (!own.html) {
        return { html: null, css: null, js: null };
    }
    const { css, js } = await getCompleteAsset(own.html, { css: own.css, js: own.js, css_minified: null, js_minified: null });
    return { html: toEditorContentMark(own.css, own.js) + own.html, css, js };
}

/**
 * the html of the blocks, see `toEditorOutput`
 */
export async function toEditorHtml(content: EditorContent[] | null | undefined): Promise<string | null> {
    return (await toEditorOutput(content)).html;
}

/**
 * the properties an item has beside its blocks: `<name>_html`, `<name>_css` and `<name>_js` - the latter two not where
 * the item has a field of its own with the name (`isOwn`)
 */
export async function toEditorProperty(name: string, content: EditorContent[] | null, isOwn: (name: string) => boolean): Promise<Record<string, string | null>> {
    const { html, css, js } = await toEditorOutput(content);
    return {
        [`${name}_html`]: html,
        ...(isOwn(`${name}_css`) ? {} : { [`${name}_css`]: css }),
        ...(isOwn(`${name}_js`) ? {} : { [`${name}_js`]: js })
    };
}

/** 
 * adds the html, css and js of every editor column of a read item (`<column>_html`, `<column>_css`, `<column>_js`)
 */
export async function extendEditorColumns(
    item: Record<string, any>,
    column: Record<string, DatabaseColumnDefinition>
): Promise<void> {
    for (const [name, definition] of Object.entries(column)) {
        if (!definition.editor) {
            continue;
        }
        // a column that is still TEXT in an existing database (it is not converted to JSONB) holds the blocks as their
        // json - read as text
        if (typeof item[name] === "string" && item[name].trim().startsWith("[")) {
            try {
                item[name] = JSON.parse(item[name]);
            } catch (error) { }
        }
        // JSONB is read as a list - anything else is no blocks of the editor
        if (!Array.isArray(item[name])) {
            item[name] = null;
        }
        // what the row has already is a field the resource was given
        Object.assign(item, await toEditorProperty(name, item[name], property => property in item));
    }
}
