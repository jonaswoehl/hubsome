import type { APIConfigPermission } from "@src/types/index.js";

/**
 * the actions a permission is given for - those of an api (`APIConfigPermission`) and those of the member access rules
 * (`MemberAccessAction`) are the same
 */
export const permissionAction = ["read", "create", "update", "delete"] as const satisfies readonly (keyof APIConfigPermission)[];

/** whether a value names one of the actions in `permissionAction` */
export function isPermissionAction(value: unknown): value is keyof APIConfigPermission {
    return (permissionAction as readonly unknown[]).includes(value);
}

/**
 * the permission of a role on a component as it is stored - without the right to read there is no component, so it is
 * always given. null: everything, also for a value that is no permission (a role from before there were any)
 */
export function toComponentPermission(value: unknown): APIConfigPermission | null {
    if (!value || typeof value !== "object") {
        return null;
    }
    const given = value as Partial<Record<keyof APIConfigPermission, unknown>>;
    const permission: APIConfigPermission = {
        read: true,
        create: given.create === true,
        update: given.update === true,
        delete: given.delete === true
    };
    return permissionAction.every(action => permission[action]) ? null : permission;
}
