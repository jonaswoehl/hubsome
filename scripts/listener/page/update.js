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
            division: [],
            role: [],
            tag: [],
            membership: [],
            policy: [],
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "tag_internal":
                case "tag_external":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            pageData.tag.push(uuid);
                        }
                    }
                    break;
                case "division":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            pageData.division.push(uuid);
                        }
                    }
                    break;
                case "membership":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            pageData.membership.push(uuid);
                        }
                    }
                    break;
                case "policy":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            pageData.policy.push(uuid);
                        }
                    }
                    break;
                case "role":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            pageData.role.push(uuid);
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
