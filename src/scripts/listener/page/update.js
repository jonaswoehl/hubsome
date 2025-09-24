/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        if (!uuid) {
            throw "missing page uuid";
        }
        const pageData = {
            uuid,
            slug: undefined,
            title: undefined,
            description: undefined,
            html: undefined,
            css: undefined,
            js: undefined,
            meta_title: undefined,
            meta_description: undefined,
            published: undefined,
            restricted: undefined,
            search_exclude: undefined,
            sitemap_exclude: undefined,
            param_allow: undefined,
            role: [],
            tag: [],
            membership: [],
            policy: [],
            collection: [],
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "membership":
                case "policy":
                case "collection":
                case "role":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            pageData[item.attributes.name].push(uuid);
                        }
                    }
                    break;
                case "tag_internal":
                case "tag_external":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            pageData.tag.push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in pageData) {
                        pageData[item.attributes.name] = item.value;
                        continue;
                    }
                    pageData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["page/update"](pageData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Seite ${pageData.title} erfolgreich aktualisiert.`
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Bearbeiten der Seite: ${error}.`
        );
    }
}
