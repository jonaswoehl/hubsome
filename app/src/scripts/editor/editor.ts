import type { DatabaseColumnDefinition, EditorContent } from "@types";

import { sanitizeEditorWrite } from "../shared/sanitize.js";
import { allowScript } from "../shared/csp.js";
import { editorCardHtml, toEditorId, getEditorCardDefinition, normalizeEditorCardData, walkEditorContent } from "./editor-card.js";

/**
 * a column of the blocks of the editor (`editor` of its definition, e.g. the description of an article): stored as
 * JSONB, served with their html as `<column>_html` - which is what gets translated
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
 * the html of every field of type editor of a read item (`<code>_html`), with what is not a list of blocks as none 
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
        item[`${code}_html`] = await toEditorHtml(item[code]);
    }
}

/**
 * the html of the blocks - a diagram (mermaid) brings the script that draws it, as the page showing the html has
 * none of its own
 */
export async function toEditorHtml(content: EditorContent[] | null | undefined): Promise<string | null> {
    if (!content || content.length === 0) {
        return null;
    }
    // loaded when needed: the table definitions take the cards from here, and they load before the engine does
    const { compileEditorContent } = await import("../shared/convert.js");
    const { html, js } = await compileEditorContent(content);
    if (!html) {
        return null;
    }
    if (!js) {
        return html;
    }
    // shown by a value, which gets no nonce
    allowScript(js);
    return `${html}\n<script>${js}</script>`;
}

/** 
 * adds the html of every editor column of a read item (`<column>_html`) 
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
        item[`${name}_html`] = await toEditorHtml(item[name]);
    }
}
