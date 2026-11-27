import type { Context, ListenerTarget, MembershipInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const membershipData: MembershipInsert = {
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        if (!membershipData.name) {
            throw "a membership needs a name";
        }
        await hook["membership/create"](membershipData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Membership {name} created successfully.", { name: membershipData.name })
        );
        client.execute("toggleOverlay", "#overlay-membership-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the membership: {error}", { error })
        );
        throw error;
    }
}
