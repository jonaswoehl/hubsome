import type { Context, EditorContent, ListenerTarget, ResourceUUID, Site } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { contentPreviewResource, setContentPreview, type ContentPreviewResource } from "@src/scripts/editor/preview.js";
import { sanitizeEditorWrite } from "@src/scripts/shared/sanitize.js";

type ListenerOptions = {
    resource: ContentPreviewResource;
    uuid: ResourceUUID;
}

/**
 * the content of the editor of a page or post changed (or its view opened) - it is kept for the preview of this
 * session, cleaned as it would be saved, nothing is saved. the preview then loads the address of the item - its saved
 * one, as the draft belongs to the item, not to its slug (see `editor/preview`)
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, getValueFromTarget, locale } = utility;
    try {
        const { resource, uuid } = options;
        if (!contentPreviewResource.includes(resource)) {
            throw `the content of ${resource} has no preview`;
        }
        const item = core.cache.core.getResourceByKey<Site>(resource, "uuid", uuid);
        if (!item) {
            throw `can not find ${resource} with uuid ${uuid}`;
        }
        const value = getValueFromTarget<string | null>("content", target, "string");
        // the editor writes its value once it is set up - the view opens (init) with the content that is saved
        const parsed: unknown = value ? JSON.parse(value) : item.content;
        const content = sanitizeEditorWrite(Array.isArray(parsed) ? parsed as EditorContent[] : []);
        setContentPreview(session.id, resource, uuid, content);
        client.execute("updateContentPreview", item.url);
    } catch (error) {
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the preview: {error}", { error })
        );
    }
}
