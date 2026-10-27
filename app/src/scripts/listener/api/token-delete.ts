import type { Context, ListenerTarget } from "@src/types/index.js";

/**
 * revokes an access token of an api - through the general `token/delete`, after checking the token
 * belongs to the api the view shows
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid, token } = options;
        if (!hook["token/access/get-by-resource"](uuid).some(item => item.uuid === token)) {
            throw `can not find token with uuid ${token} of api ${uuid}`;
        }
        await hook["token/delete"](token);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("API token revoked successfully.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while revoking the API token: {error}.", { error })
        );
        throw error;
    }
}
