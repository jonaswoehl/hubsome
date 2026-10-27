import type { Context, ListenerTarget } from "@src/types/index.js";

/**
 * replaces the secret of a webhook and shows the new one
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, session, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const secret = await hook["webhook/secret-regenerate"](options.uuid, session.getIssuer().uuid);
        await client.refresh("#webhook-secret");
        client.execute("toggleLoadingOverlay", false);
        // after the refresh, which renders the element the secret is shown in anew
        client.execute("revealToken", "#webhook-secret-revealed", secret);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while generating the secret: {error}.", { error })
        );
        throw error;
    }
}
