/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid, resource_alias } = options;
        const memberData = {
            uuid,
            first_name: undefined,
            last_name: undefined,
            email: undefined,
            password: undefined,
            business_uuid: undefined,
            gender_uuid: undefined,
            slug: undefined,
            page_uuid: undefined,
            sitemap_exclude: undefined,
            active: undefined,
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "business":
                    memberData.business_uuid = item.value;
                    break;
                case "gender":
                    memberData.gender_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in memberData) {
                        memberData[item.attributes.name] = item.value;
                        continue;
                    }
                    memberData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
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
