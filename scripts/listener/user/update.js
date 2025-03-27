/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const userData = {
            uuid,
            gender_uuid: undefined,
            first_name: undefined,
            last_name: undefined,
            email: undefined,
            business_uuid: undefined,
            role_uuid: undefined,
            email_update: undefined,
            active: undefined,
            updated_by,
            field: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "gender":
                    userData.gender_uuid = item.value;
                    break;
                case "business":
                    userData.business_uuid = item.value;
                    break;
                case "role":
                    userData.role_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in userData) {
                        userData[item.attributes.name] = item.value;
                        continue;
                    }
                    userData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["user/update"](userData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Benutzer ${userData.first_name} ${userData.last_name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Benutzers: ${error}`
        );
        throw error;
    }
}
