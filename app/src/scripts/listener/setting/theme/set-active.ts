import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        await hook["theme/set-active"](uuid);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the theme: {error}", { error })
        );
    }
}
