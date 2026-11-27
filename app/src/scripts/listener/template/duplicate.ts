import type { Context, ResourceUUID, Template } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * the first free value of a unique property of the copy of a template - `getCandidate` returns the value of the
 * attempt (1, 2, 3, …)
 */
function getFree(property: "code" | "name", getCandidate: (index: number) => string): string {
    for (let index = 1; index < 1000; index++) {
        const candidate = getCandidate(index);
        if (core.cache.core.findResourceByKey("template", property, candidate) === null) {
            return candidate;
        }
    }
    throw `no free ${property} for a copy of the template`;
}

/**
 * duplicates a template: the name and the identifier are unique, so the copy gets free ones with the addition "(Copy)",
 * resp. "_copy" (a hyphen is not allowed in the identifier). the copy is no default template, as a template with an
 * identifier of its own it is not used by the system until it is chosen
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const template = core.cache.core.getResourceByKey<Template>("template", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const code = getFree("code", (index) => (index === 1 ? `${template.code}_copy` : `${template.code}_copy_${index}`));
        const nameCopy = locale.translate("{title} (Copy)", { title: template.name ?? template.code });
        const name = getFree("name", (index) => (index === 1 ? nameCopy : `${nameCopy} ${index}`));
        const templateCreated = await hook["template/create"]({
            code,
            name,
            type: template.type,
            kind: template.kind,
            content: template.content,
            inline_css: template.inline_css,
            default: false,
            created_by: issuer
        });
        if (!templateCreated) {
            throw "the copy was not created";
        }
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Template {name} duplicated as {copy}.", { name: template.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the template: {error}", { error })
        );
        throw error;
    }
}
