/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    const { resource_alias } = options;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const memberData = {
            first_name: undefined,
            last_name: undefined,
            email: undefined,
            gender_uuid: undefined,
            created_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "gender":
                    memberData.gender_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in memberData === false) {
                        continue;
                    }
                    memberData[item.attributes.name] = item.value;
                    break;
            }
        }
        await hook["member/create"](memberData, resource_alias);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Mitglied ${memberData.first_name} ${memberData.last_name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-member-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Mitglieds: ${error}`
        );
        throw error;
    }
}
