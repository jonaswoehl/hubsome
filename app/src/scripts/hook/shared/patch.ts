import type { DatabaseTableDefinition, EventHookOptions, ExtendableResource, Resource, ResourceIdentifier, ResourceUUID, SharedTemplate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database, { getDatabaseModule } from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { checkUpdate, runEnforced } from "@src/scripts/member-access/enforce.js";

/** the columns no update writes - nothing to carry over */
const columnSystem = ["id", "uuid", "created_at", "created_by", "created_by_resource", "updated_at", "updated_by", "updated_by_resource"];

type Options = EventHookOptions & { updated_by?: string | null };

/** how the items of a resource are read and written - found by its code, see `getWriter` */
type Writer = {
    /** the table of the resource - what an update writes whether it is given or not */
    schema: DatabaseTableDefinition;
    /** the links kept in `resource_has_resource`, which an update replaces with what it is given */
    extendable: ExtendableResource[];
    get: (uuid: ResourceUUID) => Promise<Record<string, unknown> | null>;
    update: (data: Record<string, unknown>, options?: Options) => Promise<unknown>;
};

/**
 * changes the given fields of an item - unlike the update hooks, which write their columns and links whether they are
 * given or not. the columns and links not given are taken over from the stored item; fields not given are not touched
 * at all. works for every resource with an update hook: custom resources, members and the resources of hubsome
 */
export default async function (
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier,
    patch: Record<string, unknown>,
    options?: Options
): Promise<SharedTemplate> {
    // a listener of an extension under the member access rules writes as its member - see scripts/member-access/enforce.ts
    let data = patch;
    return await runEnforced(options?.as === "system", async me => {
        data = await checkUpdate(resourceCode, uuid, patch, me);
    }, () => applyPatch(uuid, resourceCode, data, options));
}

async function applyPatch(
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier,
    patch: Record<string, unknown>,
    options?: Options
): Promise<SharedTemplate> {
    const writer = await getWriter(resourceCode);
    // the row itself rather than the cache - the cache leaves columns out (e.g. the password of a member) and holds
    // relations resolved, and a column missing here would be emptied by the update
    const current = await writer.get(uuid);
    if (!current) {
        throw new StatusError(404, "not_found", `${resourceCode} with uuid ${uuid} not found`);
    }
    const carried: Record<string, unknown> = {};
    for (const column of Object.keys(writer.schema.column)) {
        if (!columnSystem.includes(column) && !(column in patch)) {
            carried[column] = current[column] ?? null;
        }
    }
    for (const { code } of writer.extendable) {
        if (!(code in patch)) {
            carried[code] = await database.resource_has_resource.all.getBySourceResourceAndCode(resourceCode, uuid, code) ?? [];
        }
    }
    const data = {
        ...carried,
        ...patch,
        uuid,
        updated_by: options?.updated_by ?? (patch.updated_by as string | undefined) ?? null
    };
    await writer.update(data, options);
    return core.cache.core.getResourceByKey<SharedTemplate>(resourceCode, "uuid", uuid);
}

/**
 * the table, the links, the read and the update of a resource, by convention: a custom resource has the table of its
 * template and is written by `shared/update` (`member/update` on the member template), a resource of hubsome has its
 * table in `database/<code>/setup.ts`, its links in `database/<code>/shared.ts` and is written by `<code>/update`
 */
async function getWriter(resourceCode: ResourceIdentifier): Promise<Writer> {
    const definition = core.cache.core.get<Resource>("resource")?.find(item => item.code === resourceCode);
    if (definition) {
        const { default: schema } = await import(`../../database/${definition.template}/setup.js`) as { default: DatabaseTableDefinition };
        if (isMemberTemplate(resourceCode)) {
            return {
                schema,
                extendable: [],
                get: uuid => database.member.data.get(uuid, resourceCode),
                update: data => hook["member/update"](data as never, resourceCode)
            };
        }
        return {
            schema,
            extendable: [],
            get: uuid => database.shared.data.get(uuid, resourceCode),
            update: (data, options) => hook["shared/update"](data as never, resourceCode, options)
        };
    }
    const table = getDatabaseModule(resourceCode);
    const update = (hook as unknown as Record<string, ((data: unknown) => Promise<unknown>) | undefined>)[`${resourceCode}/update`];
    const get = table?.data?.get;
    if (!table?.setup || !get || !update) {
        throw new StatusError(400, "not_patchable", `${resourceCode} can not be changed field by field`);
    }
    return {
        schema: table.setup,
        extendable: table.shared?.extendableResources ?? [],
        // the row, read by its columns
        get: async uuid => await get(uuid) as Record<string, unknown> | null,
        update: data => update(data)
    };
}
