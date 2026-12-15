import type {
    EventHookOptions,
    ResourceIdentifier,
    SharedTemplate,
    SharedTemplateUpdate
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

import { getChanges, recordEvent, takeSnapshot } from "../event/shared.js";
import { checkUpdate, runEnforced } from "@src/scripts/member-access/enforce.js";

export default async function (
    sharedData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<SharedTemplate> {
    // the columns left out keep their stored values - before the check, so they count as unchanged there
    const filled = fillStoredColumn(sharedData, resourceCode);
    // a listener of an extension under the member access rules writes as its member
    let data = filled;
    return await runEnforced(options?.as === "system", async me => {
        data = await checkUpdate(resourceCode, filled.uuid, filled as unknown as Record<string, unknown>, me) as unknown as SharedTemplateUpdate;
    }, () => update(data, resourceCode, options));
}

/** the columns of an item that the database writes on every update, whether they are given or not */
const columnStored = ["slug", "page_uuid", "sitemap_exclude", "published", "active"] as const;

/**
 * the data of an update with the columns it leaves out (undefined) taken from the stored item - the database writes
 * every column of `columnStored`, so a left out `published` would publish a draft and a left out `slug` would empty it.
 * `null` is a value given: it is written as it is
 */
export function fillStoredColumn(sharedData: SharedTemplateUpdate, resourceCode: ResourceIdentifier): SharedTemplateUpdate {
    const stored = core.cache.core.findResourceByKey<Record<string, unknown>>(resourceCode, "uuid", sharedData.uuid);
    if (!stored) {
        return sharedData;
    }
    const filled: Record<string, unknown> = { ...sharedData };
    for (const column of columnStored) {
        if (filled[column] === undefined && stored[column] !== undefined) {
            filled[column] = stored[column];
        }
    }
    return filled as unknown as SharedTemplateUpdate;
}

async function update(
    sharedData: SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<SharedTemplate> {
    const { uuid, slug } = sharedData;
    if (slug && slug !== core.cache.core.getResourceByKey<SharedTemplate>(resourceCode, "uuid", uuid)?.slug) {
        shared.slug.validate(slug);
    }
    const before = options?.event === false ? null : takeSnapshot(resourceCode, uuid);
    const fieldsExtracted = await hook["field/extract"](
        resourceCode,
        sharedData
    );
    // the item and the values of its fields are written together - or not at all
    await transaction(async function (client) {
        await database.shared.data.update(sharedData, resourceCode, client);
        await database.field.shared.updateResourceFields(resourceCode, uuid, fieldsExtracted, client);
    });
    const written = await core.cache.core.setCustomResourceItem(resourceCode, uuid);
    // the fields flagged `localize` go into the dictionary, so they can be translated
    await locale.dictionary.syncResourceItem(resourceCode, uuid, written);
    await core.cache.session.rebuild();
    if (options?.event !== false) {
        await recordUpdate(resourceCode, uuid, before, sharedData, options?.event);
    }
    return core.cache.core.getResourceByKey(resourceCode, "uuid", uuid);
}

/**
 * records what an update actually changed, as the value of every field before and after - an update
 * that changed nothing is not recorded, unless the caller adds data of its own
 */
export async function recordUpdate(
    resourceCode: ResourceIdentifier,
    uuid: SharedTemplate["uuid"],
    before: ReturnType<typeof takeSnapshot>,
    sharedData: Record<string, any>,
    option: EventHookOptions["event"]
): Promise<void> {
    const change = getChanges(
        before,
        takeSnapshot(resourceCode, uuid),
        Object.keys(sharedData)
    );
    await recordEvent({
        resource: resourceCode,
        resource_uuid: uuid,
        event: "update",
        created_by: sharedData.updated_by ?? null,
        data: Object.keys(change).length > 0 ? { change } : null,
        skip_without_data: true
    }, option);
}
