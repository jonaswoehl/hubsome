import type { ResourceUUID } from "@src/types/index.js";

import Handlebars, { type HelperOptions } from "handlebars";

/**
 * the card "partial" of the editor: a partial made in the backend, shown within the content. the card keeps the uuid of
 * the partial, its name is looked up when the page is rendered - so it stays when the identifier is changed, and the
 * card shows nothing once the partial is gone
 *
 * no import of the core or the engine here: the cards load before them (see `editor-card`)
 */

/** the helper the card is rendered with, see `toEditorPartial` */
export const editorPartialHelperName = "editorCardPartial";

/** what the helper gives to its block as `@editorPartial` - the name of the partial, and the partials it is within */
type EditorPartialData = { name: string; parent: ResourceUUID[] };

/**
 * the template that shows a partial by its uuid - which is checked by the caller, as it becomes part of a template
 */
export function toEditorPartial(uuid: ResourceUUID): string {
    return `{{#${editorPartialHelperName} "${uuid}"}}{{> (lookup @editorPartial "name")}}{{/${editorPartialHelperName}}}`;
}

/**
 * whether the html of a template shows a partial with the card
 */
export function includesEditorPartial(html: string, uuid: ResourceUUID): boolean {
    return html.includes(`{{#${editorPartialHelperName} "${uuid}"}}`);
}

/**
 * the helper: its block with the name of the partial - nothing for one that is not found (`findPartial`) or not
 * registered with the engine, and nothing within itself, which would never end
 */
export function createEditorPartialHelper(findPartial: (uuid: ResourceUUID) => string | null) {
    return function (this: unknown, uuid: ResourceUUID, options: HelperOptions): string {
        const name = findPartial(uuid);
        const parent = (options.data?.editorPartial as EditorPartialData | undefined)?.parent ?? [];
        if (!name || parent.includes(uuid) || !Object.hasOwn(options.data?.engine?.instance?.handlebars.partials ?? {}, name)) {
            return "";
        }
        const data = Handlebars.createFrame(options.data);
        data.editorPartial = { name, parent: [...parent, uuid] } satisfies EditorPartialData;
        return options.fn(this, { data });
    };
}
