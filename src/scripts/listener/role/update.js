/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const roleData = {
            uuid,
            name: undefined,
            code: undefined,
            component: [],
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "component":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            roleData.component.push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in roleData) {
                        roleData[item.attributes.name] = item.value;
                        continue;
                    }
                    roleData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["role/update"](roleData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Rolle ${roleData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Rolle: ${error}`
        );
        throw error;
    }
}
