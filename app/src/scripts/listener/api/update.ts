import type { APIConfigResource, APIUpdate, Context, ListenerTarget, Resource, UUID } from "@src/types/index.js";
import { InitConfig, mergeAllResourcesDefault, mergeResourceDefault } from "@src/scripts/database/api/data.js";
import { getApiCustomEndpointResourceKeyAll } from "@src/scripts/theme/active.js";
import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: UUID
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        // config is rebuilt from InitConfig
        const configTemplate = new InitConfig();
        mergeAllResourcesDefault(configTemplate.resource);
        const apiData: APIUpdate = {
            uuid,
            name: "",
            description: null,
            rate_limit: null,
            resource: null,
            resource_uuid: null,
            config: {
                access: {
                    permission: {
                        ...configTemplate.access.permission
                    }
                },
                property: {
                    exclude: []
                },
                resource: structuredClone(configTemplate.resource)
            },
            active: false,
            updated_by,
            article: null,
            business: null,
            cart: null,
            file: null,
            member: null,
            membership: null,
            order: null,
            page: null,
            post: null,
            role: null,
            user: null
        };
        // resources that can be scoped to specific entities via a multi-select in the form;
        // unrelated to config.resource above, which tracks the permission flags per resource
        for (const resource of [
            "article",
            "business",
            "cart",
            "file",
            "member",
            "membership",
            "order",
            "page",
            "post",
            "role",
            "user"
        ] as const) {
            apiData[resource] = [];
        }
        // custom resources can also be scoped to specific entities the same way
        for (const resourceItem of core.cache.core.get<Resource>("resource") ?? []) {
            apiData[resourceItem.code] = [];
        }
        const activeRegex = /^active_/gm;
        const filterQueryRegex = /^filter_query_/gm;
        const regexPermission = /^permission_/gm;
        const regexResourcePermission = /^resource_permission_/gm;
        const resourceRegex = /^resource_/gm;
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (activeRegex.test(item.attributes.name)) {
                const activeResource = item.attributes.name.replace(
                    activeRegex,
                    ""
                );
                if (!apiData.config.resource[activeResource]) {
                    continue
                }
                if (typeof item.value !== "boolean") {
                    continue
                }
                apiData.config.resource[activeResource].active = item.value;
                continue;
            }
            if (filterQueryRegex.test(item.attributes.name)) {
                const filterQueryResource = item.attributes.name.replace(
                    filterQueryRegex,
                    ""
                );
                if (!apiData.config.resource[filterQueryResource]) {
                    continue
                }
                if (typeof item.value !== "string") {
                    continue
                }
                apiData.config.resource[filterQueryResource].filter.query =
                    item.value !== "" ? item.value : null;
                continue;
            }
            if (regexResourcePermission.test(item.attributes.name)) {
                const [permission, resource] = item.attributes.name
                    .replace(regexResourcePermission, "")
                    .split("_");
                if (!resource) {
                    continue
                }
                if (permission === undefined) {
                    continue
                }
                if (!apiData.config.resource[resource]) {
                    continue
                }
                switch (permission) {
                    case "read":
                    case "create":
                    case "update":
                    case "delete":
                        if (typeof item.value !== "boolean") {
                            continue
                        }
                        apiData.config.resource[resource].permission[permission] = item.value;
                        break;
                }
                continue;
            }
            if (regexPermission.test(item.attributes.name)) {
                const permission = item.attributes.name.replace(
                    regexPermission,
                    ""
                );
                switch (permission) {
                    case "read":
                    case "create":
                    case "update":
                    case "delete":
                        if (typeof item.value !== "boolean") {
                            continue
                        }
                        apiData.config.access.permission[permission] = item.value;
                        break;
                }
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
                if (typeof item.value !== "string") {
                    continue
                }
                for (const uuid of item.value.split(",")) {
                    if (!apiData[resource as keyof APIUpdate]) {
                        continue
                    }
                    (apiData[resource as keyof APIUpdate] as string[]).push(uuid);
                }
                continue;
            }
            if (item.attributes.name in apiData === false) {
                continue;
            }
            // @ts-ignore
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
