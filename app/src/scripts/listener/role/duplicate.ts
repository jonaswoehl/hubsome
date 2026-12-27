import type { Context, ResourceUUID, Role, RoleUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { assertRoleManageable } from "@src/scripts/session/backend-access.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the columns code and name of a role */
const codeLengthMax = 50;
const nameLengthMax = 255;

/**
 * duplicates a role, e.g. from the resource list: code and name are unique, so the copy gets the code with the addition
 * "_copy" ("_copy_2", …) and the name the addition "(Copy)" - along with its components and their permissions. the
 * users of the original keep their role, the copy has none. a copy of a default role is no default role, so it can be
 * deleted
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const role = core.cache.core.getResourceByKey<Role>("role", "uuid", options.uuid);
        const roleAll = core.cache.core.get<Role>("role") ?? [];
        const { uuid: issuer } = session.getIssuer();
        const permission = Object.fromEntries((role.component ?? []).map(item => [item.uuid, item.permission ?? null]));
        assertRoleManageable(issuer, null, {
            component: role.component?.map(({ uuid }) => uuid),
            permission,
            administrator: role.administrator
        });
        const code = getCopy(role.code, codeLengthMax, (index) => index === 1 ? "_copy" : `_copy_${index}`,
            (codeCopy) => roleAll.some(item => item.code === codeCopy));
        const nameBase = locale.translate("{title} (Copy)", { title: role.name });
        const name = getCopy(nameBase, nameLengthMax, (index) => index === 1 ? "" : ` ${index}`,
            (nameCopy) => roleAll.some(item => item.name === nameCopy));
        const roleCreated = await hook["role/create"]({ code, name, created_by: issuer });
        const roleData: RoleUpdate = {
            uuid: roleCreated.uuid,
            code,
            name,
            component: role.component?.map(({ uuid }) => uuid) ?? null,
            permission,
            administrator: role.administrator,
            updated_by: issuer
        };
        await hook["role/update"](roleData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Role {code} duplicated as {copy}.", { code: role.code, copy: code })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the role: {error}", { error })
        );
        throw error;
    }
}

/**
 * the first free value of a copy: the value with the suffix of the first index that is not taken, shortened to fit
 * the column - e.g. `{code}_copy`, `{code}_copy_2`, … (with "_", as an identifier must not hold "-", "@" or whitespace)
 */
function getCopy(
    value: string,
    lengthMax: number,
    getSuffix: (index: number) => string,
    isTaken: (value: string) => boolean
): string {
    for (let index = 1; index < 1000; index++) {
        const suffix = getSuffix(index);
        const valueCopy = value.slice(0, lengthMax - suffix.length) + suffix;
        if (!isTaken(valueCopy)) {
            return valueCopy;
        }
    }
    throw `no free value for a copy of ${value}`;
}
