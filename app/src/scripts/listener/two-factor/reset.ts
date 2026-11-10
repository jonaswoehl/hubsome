import type { Context, ListenerTarget, Resource, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    /** `user`, `member` or the code of a resource on the member template */
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
};

/**
 * removes the second factor of an account from its edit view in the backend - e.g. for a lost phone. the account
 * signs in with its password alone afterwards and can set up a new one. the history of the account notes who did it
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    const resourceTemplate = (hook["cache/get-resource"]<Resource>("resource") ?? [])
        .filter(item => item.template === "member")
        .map(item => item.code);
    if (!["user", "member", ...resourceTemplate].includes(options.resource) || !options.uuid) {
        throw `no account of ${options.resource} can have a second factor`;
    }
    client.execute("toggleLoadingOverlay", true);
    try {
        await hook["two_factor/remove"](options.resource, options.uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Two-factor authentication reset.")
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while resetting the two-factor authentication: {error}.", { error })
        );
        throw error;
    }
}
