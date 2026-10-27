import type { Context, ListenerTarget, MemberInsert, ResourceIdentifier } from "@src/types/index.js";

type ListenerOptions = {
    resource_alias?: ResourceIdentifier;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    const { resource_alias } = options;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const memberData: MemberInsert = {
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            gender_uuid: getValueFromTarget("gender", target, "string"),
            created_by
        };
        await hook["member/create"](memberData, resource_alias);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Member {first_name} {last_name} created successfully.", { first_name: memberData.first_name, last_name: memberData.last_name })
        );
        client.execute("toggleOverlay", "#overlay-member-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the member: {error}", { error })
        );
        throw error;
    }
}
