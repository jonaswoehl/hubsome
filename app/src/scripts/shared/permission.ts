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
