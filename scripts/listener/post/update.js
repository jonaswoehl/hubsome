import hook from "../../hook/index.js";

export default function (target, options, utility) {
    try {
        const { client, session } = utility;
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing post uuid"
        }
        const postData = {
            uuid,
            slug,
            title,
            html,
            css,
            js,
            excerpt,
            published,
            restricted,
            featured,
            published_at,
            updated_by,
            field: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                default:
                    if (item.attributes.name in articleData) {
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
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Artikel ${articleData.name} erfolgreich aktualisiert.`);
    } catch(error) {
        throw error
    }
}