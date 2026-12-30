import type { Context, ListenerTarget, PageUpdate, ResourceUUID } from "@src/types/index.js";

import { getLocaleUpdate, isLocaleTarget, validateSlug } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        if (!uuid) {
            throw "missing page uuid";
        }
        const pageData: PageUpdate = {
            uuid,
            slug: getValueFromTarget("slug", target, "string"),
            title: getValueFromTarget("title", target, "string"),
            description: getValueFromTarget("description", target, "string"),
            content: JSON.parse(getValueFromTarget("content", target, "string")),
            meta_title: getValueFromTarget("meta_title", target, "string"),
            meta_description: getValueFromTarget("meta_description", target, "string"),
            published: getValueFromTarget("published", target, "boolean"),
            restricted: getValueFromTarget("restricted", target, "boolean"),
            search_exclude: getValueFromTarget("search_exclude", target, "boolean"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            param_allow: getValueFromTarget("param_allow", target, "boolean"),
            tag: (() => {
                let internal: string[] | null = null;
                let external: string[] | null = null;
                try {
                    internal = getValueFromTarget<string | null>("tag_internal", target, "string")?.split(",") ?? null
                } catch(error) {}
                try {
                    external = getValueFromTarget<string | null>("tag_external", target, "string")?.split(",") ?? null
                } catch(error) {}
                if (!internal && !external) {
                    return null
                }
                return [...(internal ?? []), ...(external ?? [])]
            })(),
            policy: getValueFromTarget<string | null>("policy", target, "string")?.split(",") ?? null,
            collection: getValueFromTarget<string | null>("collection", target, "string")?.split(",") ?? null,
            updated_by
        };
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name in pageData) {
                continue
            }
            // the translations of the tab "translations" (partial locale-tab) - saved below
            if (isLocaleTarget(item.attributes.name)) {
                continue
            }
            if (/tag_internal|tag_external/gm.test(item.attributes.name)) {
                continue
            }
            if (!pageData.field) {
                pageData.field = []
            }
            pageData.field.push({
                code: item.attributes.name,
                value: item.value
            })
        }
        validateSlug(pageData.slug, "page", { uuid });
        const pageUpdated = await hook["page/update"](pageData);
        const localeUpdate = getLocaleUpdate(target, uuid);
        if (localeUpdate.length > 0) {
            await hook["locale/update"](localeUpdate);
        }
        await client.refresh("#initialize-state, #overlay-initialize-state, .resource-open");
        // its preview follows a new slug - the draft it shows is the content just saved
        client.execute("updateContentPreview", pageUpdated.url);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Page {title} updated successfully.", { title: pageData.title })
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while editing the page: {error}.", { error })
        );
    }
}
