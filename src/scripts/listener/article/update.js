/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const articleData = {
            uuid,
            reference_number: undefined,
            name: undefined,
            slug: undefined,
            page_uuid: undefined,
            sitemap_exclude: undefined,
            version: undefined,
            active: undefined,
            description: undefined,
            price_cost: undefined,
            price_sales: undefined,
            stock: undefined,
            currency_uuid: undefined,
            unit_uuid: undefined,
            tax_rate_uuid: undefined,
            vendor_uuid: undefined,
            updated_by,
            child: [],
            tag: [],
            membership: [],
            field: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "tag_internal":
                case "tag_external":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            articleData.tag.push(uuid);
                        }
                    }
                    break;
                case "child":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            articleData.child.push(uuid);
                        }
                    }
                    break;
                case "membership":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            articleData.membership.push(uuid);
                        }
                    }
                    break;
                case "vendor":
                    articleData.vendor_uuid = item.value ?? null;
                    break;
                default:
                    if (item.attributes.name in articleData) {
                        articleData[item.attributes.name] = item.value;
                        continue;
                    }
                    articleData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["article/update"](articleData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Artikel ${articleData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Artikels: ${error}`
        );
    }
}
