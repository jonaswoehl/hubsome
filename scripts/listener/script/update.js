/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const scriptData = {
            uuid,
            name: undefined,
            code: undefined,
            description: undefined,
            source: undefined,
            async: undefined,
            defer: undefined,
            js: undefined,
            active: undefined,
            page: [],
            cookie: [],
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "page":
                case "cookie":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            scriptData[item.attributes.name].push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in scriptData) {
                        scriptData[item.attributes.name] = item.value;
                        continue;
                    }
                    scriptData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["script/update"](scriptData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Script ${scriptData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Bearbeiten des Scripts: ${error}`
        );
        throw error;
    }
}
