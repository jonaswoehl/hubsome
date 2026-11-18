import type { DatabaseColumnDefinition, EditorContent } from "@types";

import { compileEditorContent } from "./convert.js";

/**
 * a column of the blocks of the editor (`editor` of its definition, e.g. the description of an article): stored as
 * JSONB, served with their html as `<column>_html` - which is what gets translated (scripts/locale/shared.ts)
 */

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
        // nothing to show
        if (item.type !== "separator" && !item.data) {
            continue;
        }
        content.push({ type: item.type, data: typeof item.data === "string" ? item.data : null });
    }
    return content.length > 0 ? content : null;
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
 * the html of the blocks - a diagram (mermaid) brings the script that draws it, as the page showing the html has
 * none of its own
 */
export async function toEditorHtml(content: EditorContent[] | null | undefined): Promise<string | null> {
    if (!content || content.length === 0) {
        return null;
    }
    const { html, js } = await compileEditorContent(content);
    if (!html) {
        return null;
    }
    return js ? `${html}\n<script>${js}</script>` : html;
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
        // JSONB is read as a list - anything else is no blocks of the editor
        if (!Array.isArray(item[name])) {
            item[name] = null;
        }
        item[`${name}_html`] = await toEditorHtml(item[name]);
    }
}
