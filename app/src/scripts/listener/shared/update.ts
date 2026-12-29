import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID, SharedTemplate, SharedTemplateUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { validateSlug } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    resource_alias: ResourceIdentifier;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid, resource_alias } = options;
        const sharedData: SharedTemplateUpdate = {
            uuid,
            slug: getValueFromTarget("slug", target, "string"),
            page_uuid: getValueFromTarget("page_uuid", target, "string"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            published: getValueFromTarget("published", target, "boolean"),
            updated_by
        };
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name in sharedData) {
                continue
            }
            sharedData[item.attributes.name] = item.value;
        }
        validateSlug(sharedData.slug, resource_alias, { uuid, optional: true });
        const hadTemplate = Boolean(core.cache.core.findResourceByKey<SharedTemplate>(resource_alias, "uuid", uuid)?.page_uuid);
        await hook["shared/update"](sharedData, resource_alias);
        const item = core.cache.core.findResourceByKey<SharedTemplate>(resource_alias, "uuid", uuid);
        const hasTemplate = Boolean(item?.page_uuid);
        // the view has a preview only with a render template - it comes and goes with it
        if (hasTemplate !== hadTemplate) {
            await client.refresh();
        }
        // the preview follows a new slug or render template
        if (hasTemplate) {
            client.execute("updateContentPreview", item?.slug ? item.url ?? null : null);
        }
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Item updated successfully.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the item: {error}", { error })
        );
        throw error;
    }
}
