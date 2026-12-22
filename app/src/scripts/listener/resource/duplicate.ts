import type { Context, Field, FieldInsert, Resource, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { isApiSegmentReserved } from "@src/scripts/api/reserved.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the columns code and name of a resource */
const codeLengthMax = 50;
const nameLengthMax = 100;

/**
 * duplicates the definition of a custom resource, e.g. from the resource list: code and name are unique, so the copy
 * gets the code with the addition "_copy" ("_copy_2", …) and the name the addition "(Copy)" - along with the template,
 * the description, the identifier, the navigation and the definitions of its fields. the copy is a new, empty
 * resource: the items of the original, its media and the member access rules set for it are not copied (members
 * may do nothing with the copy until rules are set for it)
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const resource = core.cache.core.getResourceByKey<Resource>("resource", "uuid", options.uuid);
        const resourceAll = core.cache.core.get<Resource>("resource") ?? [];
        const { uuid: issuer } = session.getIssuer();
        // the code names a table, its pages and its path of the api - free of the custom resources, of every list
        // of the cache (the resources of hubsome) and of the reserved paths of the api
        const code = getCopy(resource.code, codeLengthMax, (index) => index === 1 ? "_copy" : `_copy_${index}`,
            (codeCopy) => resourceAll.some(item => item.code === codeCopy)
                || core.cache.core.cache.has(codeCopy)
                || isApiSegmentReserved(codeCopy));
        const nameBase = locale.translate("{title} (Copy)", { title: resource.name });
        const name = getCopy(nameBase, nameLengthMax, (index) => index === 1 ? "" : ` ${index}`,
            (nameCopy) => resourceAll.some(item => item.name === nameCopy));
        const fieldResource = core.cache.core.get<Field>("field")?.filter(item => item.resource === resource.code) ?? [];
        // a field is created from every given key - an undefined one is refused, so only set keys are passed. a
        // relation of the resource to itself points at the copy
        const field: FieldInsert[] = fieldResource.map(item => ({
            resource: code,
            type: item.type,
            code: item.code,
            name: item.name,
            source_resource: item.source_resource === resource.code ? code : (item.source_resource ?? null),
            source_option: item.source_option ?? null,
            description: item.description ?? null,
            prefix: item.prefix ?? null,
            suffix: item.suffix ?? null,
            localize: item.localize ?? false,
            unique: item.unique ?? false,
            required: item.required ?? false,
            position: item.position ?? null,
            created_by: issuer
        }));
        await hook["resource/create"]({
            code,
            name,
            description: resource.description ?? null,
            template: resource.template,
            identifier: resource.identifier ?? null,
            backend_component_hidden: resource.backend_component_hidden ?? false,
            backend_component_type: resource.backend_component_type ?? null,
            revision: resource.revision ?? false,
            created_by: issuer,
            field: field.length > 0 ? field : null
        });
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Resource {code} duplicated as {copy}.", { code: resource.code, copy: code })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the resource: {error}", { error })
        );
        throw error;
    }
}

/**
 * the first free value of a copy: the value with the suffix of the first index that is not taken, shortened to fit
 * the column - e.g. `{code}_copy`, `{code}_copy_2`, …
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
