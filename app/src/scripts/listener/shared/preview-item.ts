import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID, SharedTemplate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { setItemPreview, toItemPreview } from "@src/scripts/editor/item-preview.js";

type ListenerOptions = {
    resource_alias: ResourceIdentifier;
    uuid: ResourceUUID;
}

/**
 * the form of an item of a custom resource changed (or its view opened) - the values of its fields are kept for the
 * preview of this session, nothing is saved. the preview then loads the saved address of the item, which its render
 * template renders with them (see `editor/item-preview`) - an item without an address has no preview, it gets null
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, locale } = utility;
    try {
        const { resource_alias: resource, uuid } = options;
        const item = core.cache.core.findResourceByKey<SharedTemplate>(resource, "uuid", uuid);
        if (!item) {
            throw `can not find ${resource} with uuid ${uuid}`;
        }
        const value: Record<string, unknown> = {};
        for (const { attributes, value: inputValue } of target) {
            if (attributes.name) {
                value[attributes.name] = inputValue;
            }
        }
        setItemPreview(session.id, resource, uuid, await toItemPreview(resource, value));
        client.execute("updateContentPreview", item.slug && item.page_uuid ? item.url ?? null : null);
    } catch (error) {
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the preview: {error}", { error })
        );
    }
}
