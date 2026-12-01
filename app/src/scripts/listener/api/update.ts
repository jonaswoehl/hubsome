import type { APIUpdate, Context, ListenerTarget, Resource, UUID } from "@src/types/index.js";
import { InitConfig, mergeAllResourcesDefault } from "@src/scripts/database/api/data.js";
import core from "@src/scripts/core/index.js";
import { isPermissionAction } from "@src/scripts/shared/permission.js";

type ListenerOptions = {
    uuid: UUID
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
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
                    },
                    admin: false
                },
                property: {
                    mode: "exclude",
                    key: []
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
        const activeRegex = /^active_/;
        const filterQueryRegex = /^filter_query_/;
        const regexPermission = /^permission_/;
        const regexResourcePermission = /^resource_permission_/;
        const resourceRegex = /^resource_/;
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name === "access_admin") {
                apiData.config.access.admin = item.value === true;
                continue;
            }
            if (item.attributes.name === "access_unpublished") {
                apiData.config.access.unpublished = item.value === true;
                continue;
            }
            // whether the keys below are the only ones returned or the ones removed from every api response
            if (item.attributes.name === "property_mode") {
                if (item.value !== "include" && item.value !== "exclude") {
                    continue
                }
                apiData.config.property.mode = item.value;
                continue;
            }
            // comma separated property keys, see `property_mode`
            if (item.attributes.name === "property_key") {
                if (typeof item.value !== "string") {
                    continue
                }
                const key = item.value
                    .split(",")
                    .map((property) => property.trim())
                    .filter((property) => property !== "");
                apiData.config.property.key = Array.from(new Set(key));
                continue;
            }
            // property settings per resource, custom endpoint and custom resource, replacing the global ones if a mode is selected
            if (
                item.attributes.name.startsWith("property_mode_") ||
                item.attributes.name.startsWith("property_key_")
            ) {
                const isMode = item.attributes.name.startsWith("property_mode_");
                const propertyResource = item.attributes.name.replace(
                    isMode ? "property_mode_" : "property_key_",
                    ""
                );
                const resourceConfig = apiData.config.resource[propertyResource];
                if (!resourceConfig) {
                    continue
                }
                resourceConfig.property ??= {
                    mode: null,
                    key: null
                };
                if (typeof item.value !== "string") {
                    continue
                }
                if (isMode) {
                    resourceConfig.property.mode =
                        item.value === "include" || item.value === "exclude"
                            ? item.value
                            : null;
                    continue
                }
                const key = item.value
                    .split(",")
                    .map((property) => property.trim())
                    .filter((property) => property !== "");
                resourceConfig.property.key = Array.from(new Set(key));
                continue;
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
                // the action, then the resource - which may hold an underscore itself (tax_rate, payment_method)
                const rest = item.attributes.name.replace(regexResourcePermission, "");
                const permission = rest.slice(0, rest.indexOf("_"));
                const resource = rest.slice(rest.indexOf("_") + 1);
                if (!resource) {
                    continue
                }
                if (permission === undefined) {
                    continue
                }
                if (!apiData.config.resource[resource]) {
                    continue
                }
                if (isPermissionAction(permission) && typeof item.value === "boolean") {
                    apiData.config.resource[resource].permission[permission] = item.value;
                }
                continue;
            }
            if (regexPermission.test(item.attributes.name)) {
                const permission = item.attributes.name.replace(
                    regexPermission,
                    ""
                );
                if (isPermissionAction(permission) && typeof item.value === "boolean") {
                    apiData.config.access.permission[permission] = item.value;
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
        apiData.resource = apiData.resource || null;
        apiData.resource_uuid = apiData.resource_uuid || null;
        await hook["api/update"](apiData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("API {name} updated successfully.", { name: apiData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the API: {error}", { error })
        );
        throw error;
    }
}
