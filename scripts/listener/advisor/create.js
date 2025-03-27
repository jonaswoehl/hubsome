/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const advisorData = {
            first_name: undefined,
            last_name: undefined,
            email: undefined,
            gender_uuid: undefined,
            business_uuid: undefined,
            created_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "business":
                    advisorData.business_uuid = item.value;
                    break;
                case "gender":
                    advisorData.gender_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in advisorData === false) {
                        continue;
                    }
                    advisorData[item.attributes.name] = item.value;
                    break;
            }
        }
        await hook["advisor/create"](advisorData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Berater ${advisorData.first_name} ${advisorData.last_name} erfolgreich erstellt.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Beraters: ${error}.`
        );
    }
}
