/**
 * the preview of an item of a custom resource (shared/edit): the page of the item - its render template with the item
 * as its context - in an iframe next to its fields, with the values as they are in the form. nothing is saved. every
 * change is kept on the server for the session of the user by the listener shared/preview-item, the page of the item
 * then shows them while its address carries the parameter of the preview (see shared/preview). the listener is only
 * bound in the view to edit the item, so a session has a draft of an item only if its user may edit it - a draft shows
 * the item even if it is not published
 *
 * a draft holds the values of the fields of the item as the theme gets them from the cache: the cards of an editor
 * field with their html (`<code>_html`, with `<code>_css` and `<code>_js`), the item of a select, the items of a multi
 * select, numbers, dates and json. the slug, the render template and the status of the item stay the saved ones - the
 * draft belongs to the item, its address is the saved one. images and files are uploaded at once, they need no draft
 */

import type { Field, ResourceIdentifier, ResourceUUID, SessionId } from "@types";

import core from "@src/scripts/core/index.js";
import { editorCardHtml, toEditorBlocks, toEditorProperty } from "@src/scripts/editor/editor.js";
import { createPreviewDraft, previewQueryName } from "@src/scripts/shared/preview.js";
import { toInputDate } from "@src/scripts/shared/date.js";

/** the values of the fields of an item, by session and item (`<resource>:<uuid>`) */
const draft = createPreviewDraft<Record<string, unknown>>();

/** the types of fields whose value is not sent with the form - an upload is saved at once */
const fieldTypeUploaded: Field["type"][] = ["media", "multi_media", "file"];

/**
 * keeps the values of the fields of an item for the preview of a session
 */
export function setItemPreview(sessionId: SessionId, resource: ResourceIdentifier, uuid: ResourceUUID, value: Record<string, unknown>): void {
    draft.set(sessionId, `${resource}:${uuid}`, value);
}

/**
 * the values of the preview of an item for a request - null without the parameter of the preview, or without a draft
 * of the session for this item
 */
export function getItemPreview(sessionId: SessionId | null | undefined, query: Record<string, unknown> | null | undefined, resource: ResourceIdentifier, uuid: ResourceUUID): Record<string, unknown> | null {
    if (!sessionId || query?.[previewQueryName.content] === undefined) {
        return null;
    }
    return draft.get(sessionId, `${resource}:${uuid}`);
}

/**
 * the values of the fields of an item as the theme gets them, from the values of its form (by the name of each input,
 * as the listener of the form gets them). a field the form does not send keeps its saved value, a value that can not
 * be read (e.g. json that is not complete yet) as well
 */
export async function toItemPreview(resource: ResourceIdentifier, value: Record<string, unknown>): Promise<Record<string, unknown>> {
    const fields = (core.cache.core.get<Field>("field") ?? []).filter(item => item.resource === resource);
    const result: Record<string, unknown> = {};
    for (const field of fields) {
        if (!(field.code in value) || fieldTypeUploaded.includes(field.type)) {
            continue;
        }
        try {
            Object.assign(result, await toFieldPreview(field, value[field.code], fields));
        } catch {
            continue;
        }
    }
    return result;
}

/**
 * the value of one field as the theme gets it - an editor field with its html, css and js
 */
async function toFieldPreview(field: Field, value: unknown, fields: Field[]): Promise<Record<string, unknown>> {
    const empty = value === null || value === undefined || (typeof value === "string" && value.trim() === "");
    switch (field.type) {
        case "editor": {
            const content = toEditorBlocks(value, editorCardHtml, field.code);
            return { [field.code]: content, ...(await toEditorProperty(field.code, content, name => fields.some(item => item.code === name))) };
        }
        case "json":
            return { [field.code]: empty ? null : typeof value === "string" ? JSON.parse(value) : value };
        case "integer":
        case "decimal":
        case "decimal_precise": {
            const number = Number(value);
            return { [field.code]: empty || Number.isNaN(number) ? null : number };
        }
        case "boolean":
            return { [field.code]: value === true || value === "true" || value === "on" };
        case "date":
            return { [field.code]: toInputDate(value) };
        case "select":
            return { [field.code]: empty || !field.source_resource ? null : findItem(field.source_resource, String(value)) };
        case "multi_select":
            return {
                [field.code]: field.source_resource
                    ? toUuidList(value).map(uuid => findItem(field.source_resource!, uuid)).filter(item => item !== null)
                    : []
            };
        default:
            return { [field.code]: empty ? null : value };
    }
}

/**
 * an item of a resource from the core cache, with its fields resolved - null if there is none with the uuid
 */
function findItem(resource: ResourceIdentifier, uuid: string): Record<string, unknown> | null {
    return core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid) ?? null;
}

/**
 * the uuids of the value of a multi select - separated by commas (the partial input/multi-select, a uuid may carry its
 * resource after a colon), or a list of uuids or of `{ uuid }`
 */
function toUuidList(value: unknown): string[] {
    const list: unknown[] = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
    return list
        .map(item => typeof item === "object" && item !== null && "uuid" in item ? String(item.uuid) : String(item ?? ""))
        .map(item => item.split(":")[0]!.trim())
        .filter(Boolean);
}
