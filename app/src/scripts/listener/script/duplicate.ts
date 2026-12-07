import type { Context, ResourceUUID, Script, ScriptUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * the first free value for a unique column of the copy: the value itself, then with the addition " 2", " 3", …
 */
function getFree(value: string, isTaken: (value: string) => boolean, separator: string): string {
    for (let index = 1; index < 1000; index++) {
        const valueCopy = index === 1 ? value : `${value}${separator}${index}`;
        if (!isTaken(valueCopy)) {
            return valueCopy;
        }
    }
    throw `no free value for a copy of ${value}`;
}

/**
 * duplicates a script, e.g. from the resource list: the name and the id are unique, so the copy gets the name with
 * the addition "(Copy)" and the id with the addition "-copy" - along with the description, the variant with its
 * fields (the source with async and defer, the inline code or the markup), its position and the pages and cookies it is assigned
 * to. the copy is inactive, so it is not loaded on the website unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const script = core.cache.core.getResourceByKey<Script>("script", "uuid", options.uuid);
        if (!script) {
            throw `script with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const name = getFree(
            locale.translate("{title} (Copy)", { title: script.name }),
            (nameCopy) => core.cache.core.findResourceByKey("script", "name", nameCopy) !== null,
            " "
        );
        const code = getFree(
            `${script.code}-copy`,
            (codeCopy) => core.cache.core.findResourceByKey("script", "code", codeCopy) !== null,
            "-"
        );
        const scriptCreated = await hook["script/create"]({ name, code, active: false, created_by: issuer });
        const scriptData: ScriptUpdate = {
            uuid: scriptCreated.uuid,
            name,
            code,
            description: script.description,
            type: script.type,
            source: script.source,
            defer: script.defer,
            async: script.async,
            js: script.js,
            html: script.html,
            position: script.position,
            active: false,
            updated_by: issuer,
            page: script.page?.map(({ uuid }) => uuid) ?? null,
            cookie: script.cookie?.map(({ uuid }) => uuid) ?? null
        };
        await hook["script/update"](scriptData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Script {name} duplicated as {copy}.", { name: script.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the script: {error}", { error })
        );
        throw error;
    }
}
