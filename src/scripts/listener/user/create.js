/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const userData = {
            first_name: undefined,
            last_name: undefined,
            email: undefined,
            gender_uuid: undefined,
            role_uuid: undefined,
            created_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "gender":
                    userData.gender_uuid = item.value;
                    break;
                case "role":
                    userData.role_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in userData === false) {
                        continue;
                    }
                    userData[item.attributes.name] = item.value;
                    break;
            }
        }
        await hook["user/create"](userData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Benutzer ${userData.first_name} ${userData.last_name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-user-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Benutzers: ${error}.`
        );
        client.execute("toggleOverlay", "#overlay-user-create", false);
        throw error;
    }
}
