import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    resource_alias?: ResourceIdentifier;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, session, locale } = utility;
    const { uuid } = options;
    client.execute("toggleLoadingOverlay", true);
    try {
        const issuer = session.getIssuer();
        await hook["passkey/delete"](issuer.resource, issuer.uuid, uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Passkey deleted successfully.")
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the passkey: {error}.", { error })
        );
        throw error;
    }
}
