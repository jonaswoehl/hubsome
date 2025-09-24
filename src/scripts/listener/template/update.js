/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing tax_rate uuid";
        }
        const templateData = {
            uuid,
            type: undefined,
            kind: undefined,
            name: undefined,
            code: undefined,
            html: undefined,
            css: undefined,
            js: undefined,
            inline_css: undefined,
            parent: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "parent":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            templateData[item.attributes.name].push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in templateData) {
                        templateData[item.attributes.name] = item.value;
                    }
                    break;
            }
        }
        await hook["template/update"](templateData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Vorlage ${templateData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-template-create", false);
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Vorlage: ${error}`
        );
    }
}
