import type { Context, ListenerTarget, MembershipUpdate, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing membership uuid";
        }
        const membershipData: MembershipUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            // the blocks of the editors - an empty editor is no description
            description_external: JSON.parse(getValueFromTarget("description_external", target, "string") || "null"),
            description_internal: JSON.parse(getValueFromTarget("description_internal", target, "string") || "null"),
            updated_by
        };
        if (!membershipData.name) {
            throw "a membership needs a name";
        }
        await hook["membership/update"](membershipData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Membership {name} updated successfully.", { name: membershipData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the membership: {error}", { error })
        );
        throw error;
    }
}
