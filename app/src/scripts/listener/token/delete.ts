import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    /** the element that is re-rendered (e.g. "#preview-tokens") - without it, the whole view */
    refresh?: string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        const { uuid } = options;
        await hook["token/delete"](uuid);
        await client.refresh(options.refresh);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Token deleted successfully.")
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the token: {error}", { error })
        );
    }
}
