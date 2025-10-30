import type { Context, ListenerTarget, MemberUpdate, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    resource_alias?: ResourceIdentifier;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid, resource_alias } = options;
        const memberData: MemberUpdate = {
            uuid,
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            password: getValueFromTarget("password", target, "string"),
            business_uuid: getValueFromTarget("business_uuid", target, "string"),
            gender_uuid: getValueFromTarget("gender_uuid", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            page_uuid: getValueFromTarget("page_uuid", target, "string"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name in memberData) {
                continue
            }
            if (!memberData.field) {
                memberData.field = []
            }
            memberData.field.push({
                code: item.attributes.name,
                value: item.value
            })
        }
        await hook["member/update"](memberData, resource_alias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Mitglied ${memberData.first_name} ${memberData.last_name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Fehler bei der Aktualisierung des Mitglieds: ${error}`
        );
        throw error;
    }
}
