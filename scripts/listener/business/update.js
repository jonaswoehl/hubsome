/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const businessData = {
            uuid,
            name: undefined,
            alias: undefined,
            slug: undefined,
            page_uuid: undefined,
            sitemap_exclude: undefined,
            street: undefined,
            street_number: undefined,
            postal_code: undefined,
            city: undefined,
            country_uuid: undefined,
            reference_number: undefined,
            website: undefined,
            email_update: undefined,
            active: undefined,
            advisor: [],
            tag: [],
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "country":
                    businessData.country_uuid = item.value;
                    break;
                case "tag_external":
                case "tag_internal":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            businessData.tag.push(uuid);
                        }
                    }
                    break;
                case "advisor":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            businessData.advisor.push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in businessData) {
                        businessData[item.attributes.name] = item.value;
                        continue;
                    }
                    businessData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["business/update"](businessData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Unternehmen ${businessData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Unternehemns: ${error}`
        );
        client.execute("toggleLoadingOverlay", false);
        throw error;
    }
}
