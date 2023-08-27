import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    try {
        const { client, session } = utility;
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing post uuid"
        }
        const postData = {
            uuid,
            slug: undefined,
            title: undefined,
            html: undefined,
            css: undefined,
            js: undefined,
            excerpt: undefined,
            published: undefined,
            restricted: undefined,
            featured: undefined,
            published_at: undefined,
            updated_by,
            field: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                default:
                    if (item.attributes.name in postData) {
                        postData[item.attributes.name] = item.value;
                        continue
                    }
                    postData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    })
                    break;
            }
        }
        console.log(postData)
        await hook["post/update"](postData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Artikel ${postData.slug} erfolgreich aktualisiert.`);
    } catch(error) {
        throw error
    }
}