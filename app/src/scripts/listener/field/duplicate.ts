import type { Context, Field, FieldInsert, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a field definition, e.g. from the resource list: the code is unique per resource and names a column, so
 * the copy gets the code with the addition "_copy" ("_copy_2", "_copy_3", …) and the name the addition "(Copy)" -
 * along with the data type, the source, the description, the prefix and suffix, the position and the flags. the copy
 * is added to the same resource, as an empty column - the values of the original are not copied
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const field = core.cache.core.getResourceByKey<Field>("field", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const fieldResource = core.cache.core.get<Field>("field")?.filter(item => item.resource === field.resource) ?? [];
        const code = getCodeCopy(field.code, (codeCopy) => fieldResource.some(item => item.code === codeCopy));
        const name = locale.translate("{title} (Copy)", { title: field.name });
        // the column is created from every given key - an undefined one is refused, so only set keys are passed
        const fieldData: FieldInsert = {
            resource: field.resource,
            type: field.type,
            code,
            name,
            source_resource: field.source_resource ?? null,
            source_option: field.source_option ?? null,
            description: field.description ?? null,
            prefix: field.prefix ?? null,
            suffix: field.suffix ?? null,
            localize: field.localize ?? false,
            unique: field.unique ?? false,
            required: field.required ?? false,
            position: field.position ?? null,
            created_by: issuer
        };
        await hook["field/create"](fieldData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Field {code} duplicated as {copy}.", { code: field.code, copy: code })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the field: {error}", { error })
        );
        throw error;
    }
}

/**
 * the first free code of a copy: `{code}_copy`, then `{code}_copy_2`, … - with "_", as codes name columns and must not
 * hold "-", "@" or whitespace
 */
function getCodeCopy(code: string, isTaken: (code: string) => boolean): string {
    for (let index = 1; index < 1000; index++) {
        const codeCopy = index === 1 ? `${code}_copy` : `${code}_copy_${index}`;
        if (!isTaken(codeCopy)) {
            return codeCopy;
        }
    }
    throw `no free code for a copy of ${code}`;
}
