import type { APIConfigPermission, Context, ListenerTarget, ResourceUUID, RoleUpdate } from "@src/types/index.js";

import { assertRoleManageable } from "@src/scripts/session/backend-access.js";
import { isPermissionAction, toComponentPermission } from "@src/scripts/shared/permission.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const roleData: RoleUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            component: getComponent(target),
            permission: getPermission(target),
            administrator: getValueFromTarget("administrator", target, "boolean"),
            updated_by
        };
        assertRoleManageable(updated_by, uuid, {
            component: roleData.component,
            permission: roleData.permission,
            administrator: roleData.administrator
        });
        await hook["role/update"](roleData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Role {name} updated successfully.", { name: roleData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the role: {error}", { error })
        );
        throw error;
    }
}

/**
 * the components of both tiles of the role: those of the navigation (`component`) and the entries of the settings
 * (`component_setting`) - null if the form holds neither
 */
function getComponent(target: ListenerTarget | ListenerTarget[]): ResourceUUID[] | null {
    const value = (Array.isArray(target) ? target : [target])
        .filter(item => ["component", "component_setting"].includes(String(item.attributes.name)))
        .map(item => item.value)
        .filter((item): item is string => typeof item === "string");
    if (value.length === 0) {
        return null;
    }
    return value.flatMap(item => item.split(",")).filter(Boolean);
}

/**
 * the permissions of the components, from the checkboxes `permission:<uuid of the component>:<action>` - null if the
 * form holds none, which keeps them as they are
 */
function getPermission(target: ListenerTarget | ListenerTarget[]): Record<ResourceUUID, APIConfigPermission | null> | null {
    const given: Record<ResourceUUID, Partial<APIConfigPermission>> = {};
    for (const item of Array.isArray(target) ? target : [target]) {
        const [prefix, uuid, action] = String(item.attributes.name).split(":");
        if (prefix === "permission" && uuid && isPermissionAction(action)) {
            given[uuid] = { ...given[uuid], [action]: item.value === true };
        }
    }
    const permission = Object.entries(given).map(([uuid, value]) => [uuid, toComponentPermission(value)] as const);
    return permission.length > 0 ? Object.fromEntries(permission) : null;
}
