import type { Context, ListenerTarget } from "@src/types/index.js";

/**
 * the card variants of the shop settings: whether variants take over what they leave empty from their parent article
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    const { uuid: updatedBy } = session.getIssuer();
    let inherit = false;
    for (const item of target) {
        if (item.attributes.name === "article_parent_inherit") {
            inherit = item.value === true;
        }
    }
    try {
        client.execute("toggleLoadingOverlay", true);
        // inheritance only works with both flags on - the screen offers them as one switch
        await hook["setting/core/update-article"]({ relationship: { parent: { inherit, overwrite: inherit } } }, updatedBy);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("The shop settings were saved.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while saving the shop settings: {error}", { error })
        );
    }
}
