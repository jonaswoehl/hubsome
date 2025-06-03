/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing post uuid";
        }
        const postData = {
            uuid,
            slug: undefined,
            title: undefined,
            html: undefined,
            css: undefined,
            js: undefined,
            meta_title: undefined,
            meta_description: undefined,
            excerpt: undefined,
            published: undefined,
            restricted: undefined,
            featured: undefined,
            search_exclude: undefined,
            sitemap_exclude: undefined,
            param_allow: undefined,
            published_at: undefined,
            updated_by,
            author: [],
            tag: [],
            policy: [],
            collection: [],
            field: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "author":
                case "policy":
                case "collection":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            postData[item.attributes.name].push(uuid);
                        }
                    }
                    break;
                case "tag_external":
                case "tag_internal":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            postData.tag.push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in postData) {
                        postData[item.attributes.name] = item.value;
                        continue;
                    }
                    postData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["post/update"](postData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Beitrag ${postData.slug} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler bei der Aktualisierung des Beitrags: ${error}`
        );
        throw error;
    }
}
