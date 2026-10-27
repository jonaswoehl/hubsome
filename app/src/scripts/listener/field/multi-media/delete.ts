import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
    /** the code of the `multi_media` field */
    field: string;
    /** the name of the image - see the `field/multi-media/get` hook */
    name: string;
}

/**
 * removes one image of a `multi_media` field
 */
export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        await hook["field/multi-media/delete"](options.resource, options.uuid, options.field, options.name);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the image: {error}", { error })
        );
        throw error;
    }
}
