import type { API, Field, FieldRaw } from "@src/types/index.js";
import type { PoolClient } from "pg";

import fs from "fs/promises";
import path from "path";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { announce } from "@src/scripts/core/cluster/sync.js";
import file from "@src/scripts/file/index.js";
import locale from "@src/scripts/locale/index.js";
import { clearMemberAccessContext } from "@src/scripts/member-access/context.js";
import { renameMemberAccessField } from "@src/scripts/member-access/rename.js";
import { getField } from "@src/scripts/member-access/validate.js";
import { renameApiConfigField } from "@src/scripts/api/rename.js";
import { getMemberAccessExtension, getMemberAccessResources, loadMemberAccessAdmin } from "@src/scripts/member-access/rules.js";

/** the types whose values are files */
const typeFile: Field["type"][] = ["media", "multi_media", "file"];

/**
 * throws when the rules of an extension name the field: they are part of its code, so they would keep the old id - and
 * a field they close to members would be open under the new one
 */
export function assertRenamable(field: FieldRaw, code: string): void {
    for (const resource of getMemberAccessResources()) {
        const declared = getMemberAccessExtension(resource);
        if (declared && renameMemberAccessField(resource, declared.rule, field.resource, field.code, code) !== declared.rule) {
            throw `the id of the field ${field.code} can not change - the member access rules of the extension ${declared.extension_code} name it`;
        }
    }
}

/**
 * takes along what is kept under the id of a field when it changes: the links of a relation, the translations, the
 * versions of the items, the property that names an item, the member access rules, the settings of the api keys (see
 * api/rename.ts) and the files. the column itself is renamed by the caller, in the same transaction - the files last,
 * as they are put back should it fail
 */
export async function renameField(field: FieldRaw, code: string, client: PoolClient): Promise<{ undo: () => Promise<void> }> {
    const { resource, code: from, type } = field;
    if (type === "multi_select") {
        await database.resource_has_resource.all.renameCode(resource, from, code, client);
    }
    for (const property of new Set([from, locale.shared.getFieldLocalizeProperty(field)])) {
        await database.locale.data.renameResourceProperty(resource, property, code + property.slice(from.length), client);
    }
    await database.revision.data.renameProperty(resource, from, code, client);
    await database.resource.data.renameIdentifier(resource, from, code, client);
    for (const { resource: ruled, rule } of await database.member_access.all.get()) {
        const renamed = renameMemberAccessField(ruled, rule, resource, from, code);
        if (renamed !== rule) {
            await database.member_access.data.updateRule(ruled, renamed, client);
        }
    }
    // left behind, a field an api key leaves out would be in its answers under the new id
    const { rows: keys } = await client.query<{ uuid: string; config: API["config"] | null }>("SELECT uuid, config FROM api");
    for (const { uuid, config } of keys) {
        const renamed = config ? renameApiConfigField(config, resource, from, code, (start, part) => getField(start, part)?.source_resource ?? null) : config;
        if (renamed !== config) {
            await client.query("UPDATE api SET config = $2 WHERE uuid = $1", [uuid, JSON.stringify(renamed)]);
        }
    }
    return await renameFiles(field, code, client);
}

async function renameFiles(field: FieldRaw, code: string, client: PoolClient): Promise<{ undo: () => Promise<void> }> {
    const { resource, code: from, type } = field;
    const done: [string, string][] = [];
    const undo = async function () {
        for (const [before, after] of done.splice(0).reverse()) {
            await fs.rename(after, before).catch(error => console.error(`[field] ${after} could not be moved back to ${before}`, error));
        }
    };
    if (!typeFile.includes(type)) {
        return { undo };
    }
    // the images of a list have names of their own
    const nameByCode = type !== "multi_media";
    const move = async function (before: string, after: string) {
        await fs.rename(before, after);
        done.push([before, after]);
    };
    try {
        for (const uuid of await database.file.data.renameMediaType(resource, from, code, { rename_file: nameByCode }, client)) {
            const directory = (name: string) => file.utility.makePathAbsolute(file.utility.createMediaPathRelative(resource, uuid, name), "media");
            const target = directory(code);
            if (!await fs.access(directory(from)).then(() => true, () => false)) {
                // the files are gone already - only the database knew them
                continue;
            }
            await move(directory(from), target);
            for (const name of nameByCode ? await fs.readdir(target) : []) {
                if (name.startsWith(`${from}.`) || name.startsWith(`${from}_`)) {
                    await move(path.join(target, name), path.join(target, code + name.slice(from.length)));
                }
            }
        }
    } catch (error) {
        await undo();
        throw error;
    }
    return { undo };
}

/**
 * the cache after the id of a field changed - the field itself is in it already
 */
export async function cacheRenamed(field: FieldRaw): Promise<void> {
    await core.cache.core.initializeResource("locale");
    await core.cache.core.initializeResource("api");
    if (typeFile.includes(field.type)) {
        await core.cache.core.initializeResource("file");
    }
    await core.cache.core.initializeResourceDefinition();
    await loadMemberAccessAdmin();
    announce("member_access");
    clearMemberAccessContext();
    await core.cache.core.initializeResource(field.resource);
    await locale.dictionary.cacheResourceLocaleWithDependents(field.resource);
}
