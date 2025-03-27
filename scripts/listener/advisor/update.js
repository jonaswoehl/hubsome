/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const advisorData = {
            uuid,
            first_name: undefined,
            last_name: undefined,
            gender_uuid: undefined,
            title: undefined,
            email: undefined,
            password: undefined,
            business_uuid: undefined,
            division_uuid: undefined,
            email_update: undefined,
            active: undefined,
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "gender":
                    advisorData.gender_uuid = item.value;
                    break;
                case "business":
                    advisorData.business_uuid = item.value;
                    break;
                case "division":
                    advisorData.division_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in advisorData) {
                        advisorData[item.attributes.name] = item.value;
                        continue;
                    }
                    advisorData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["advisor/update"](advisorData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Berater ${advisorData.first_name} ${advisorData.last_name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Bearbeiten des Beraters: ${error}`
        );
        throw error;
    }
}
