/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const cookieData = {
            uuid,
            code: undefined,
            type: undefined,
            name: undefined,
            description: undefined,
            business_uuid: undefined,
            necessary: undefined,
            active: undefined,
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "business":
                    cookieData.business_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in cookieData) {
                        cookieData[item.attributes.name] = item.value;
                        continue;
                    }
                    cookieData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["cookie/update"](cookieData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Cookie ${cookieData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Bearbeiten des Cookies: ${error}`
        );
        throw error;
    }
}
