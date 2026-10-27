import type { Context, ListenerTarget } from "@src/types/index.js";

/**
 * creates an access token for an api and shows it the one time it is available in plain text - see
 * `revealToken` in static/assets/scripts/main.ts
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const name = getValueFromTarget<string | null>("token_name", target, "string");
        const { token } = await hook["token/access/create"]({ api_uuid: uuid, name });
        await client.refresh("#api-token");
        client.execute("toggleLoadingOverlay", false);
        // after the refresh, which renders the element the token is shown in anew
        client.execute("revealToken", "#api-token-created", token);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the API token: {error}.", { error })
        );
        throw error;
    }
}
