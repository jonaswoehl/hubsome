import type { Context, Global, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * the first free identifier of the copy of a variable: `{code}_copy`, then `{code}_copy_2`, … - the identifier is
 * unique, and a hyphen is not allowed in it (see shared/identifier)
 */
function getCodeCopy(code: string): string {
    for (let index = 1; index < 1000; index++) {
        const codeCopy = index === 1 ? `${code}_copy` : `${code}_copy_${index}`;
        if (core.cache.core.findResourceByKey("global", "code", codeCopy) === null) {
            return codeCopy;
        }
    }
    throw `no free identifier for a copy of ${code}`;
}

/**
 * duplicates a variable, e.g. from the resource list: the copy gets the name with the addition "(Copy)" and the
 * identifier with the addition "_copy" - along with the value, the description and the settings. the value of an
 * encrypted variable is a secret, it is not copied: the copy stays encrypted and gets its value on its own
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const global = core.cache.core.getResourceByKey<Global>("global", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const code = getCodeCopy(global.code);
        const name = locale.translate("{title} (Copy)", { title: global.name ?? global.code });
        const globalCreated = await hook["global/create"]({
            code,
            name,
            ...(global.encrypt ? {} : { value: global.value }),
            description: global.description,
            localize: global.localize,
            encrypt: global.encrypt,
            created_by: issuer
        });
        if (!globalCreated) {
            throw "the copy was not created";
        }
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Variable {name} duplicated as {copy}.", { name: global.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the variable: {error}", { error })
        );
        throw error;
    }
}
