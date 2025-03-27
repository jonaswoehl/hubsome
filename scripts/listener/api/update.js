/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const apiData = {
            uuid,
            name: undefined,
            description: undefined,
            rate_limit: undefined,
            resource: undefined,
            resource_uuid: undefined,
            config: {
                permission: {
                    edit: undefined,
                    read: undefined,
                    write: undefined
                },
                property: {
                    exclude: []
                },
                resource: {}
            },
            active: undefined,
            updated_by
        };
        for (const resource of [
            "advisor",
            "article",
            "business",
            "cart",
            "division",
            "file",
            "member",
            "membership",
            "order",
            "page",
            "post",
            "role",
            "user"
        ]) {
            apiData[resource] = [];
            apiData.config.resource[resource] = {
                active: undefined,
                filter: {
                    query: undefined
                },
                permission: {
                    edit: undefined,
                    read: undefined,
                    write: undefined
                }
            };
        }
        const activeRegex = /^active_/gm;
        const filterQueryRegex = /^filter_query_/gm;
        const regexPermission = /^permission_/gm;
        const regexResourcePermission = /^resource_permission_/gm;
        const resourceRegex = /^resource_/gm;
        for (const item of target) {
            if (activeRegex.test(item.attributes.name)) {
                const activeResource = item.attributes.name.replace(
                    activeRegex,
                    ""
                );
                apiData.config.resource[activeResource].active = item.value;
                continue;
            }
            if (filterQueryRegex.test(item.attributes.name)) {
                const filterQueryResource = item.attributes.name.replace(
                    filterQueryRegex,
                    ""
                );
                apiData.config.resource[filterQueryResource].filter.query =
                    item.value !== "" ? item.value : null;
                continue;
            }
            if (regexResourcePermission.test(item.attributes.name)) {
                const [permission, resource] = item.attributes.name
                    .replace(regexResourcePermission, "")
                    .split("_");
                apiData.config.resource[resource].permission[permission] =
                    item.value;
                continue;
            }
            if (regexPermission.test(item.attributes.name)) {
                const permission = item.attributes.name.replace(
                    regexPermission,
                    ""
                );
                apiData.config.permission[permission] = item.value;
            }
            if (
                resourceRegex.test(item.attributes.name) &&
                !["resource_uuid"].includes(item.attributes.name)
            ) {
                const resource = item.attributes.name.replace(
                    resourceRegex,
                    ""
                );
                if (!item.value) {
                    continue;
                }
                for (const uuid of item.value.split(",")) {
                    apiData[resource].push(uuid);
                }
                continue;
            }
            if (item.attributes.name in apiData === false) {
                continue;
            }
            apiData[item.attributes.name] = item.value;
        }
        await hook["api/update"](apiData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `API ${apiData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der API: ${error}`
        );
        throw error;
    }
}
