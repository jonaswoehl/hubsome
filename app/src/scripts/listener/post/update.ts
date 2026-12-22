import type { Context, ListenerTarget, PostUpdate, ResourceUUID } from "@src/types/index.js";

import { getLocaleUpdate, isLocaleTarget, toSessionDate, validateSlug } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing post uuid";
        }
        const postData: PostUpdate = {
            uuid,
            slug: getValueFromTarget("slug", target, "string"),
            title: getValueFromTarget("title", target, "string"),
            content: JSON.parse(getValueFromTarget("content", target, "string")),
            meta_title: getValueFromTarget("meta_title", target, "string"),
            meta_description: getValueFromTarget("meta_description", target, "string"),
            excerpt: getValueFromTarget("excerpt", target, "string"),
            published: getValueFromTarget("published", target, "boolean"),
            restricted: getValueFromTarget("restricted", target, "boolean"),
            featured: getValueFromTarget("featured", target, "boolean"),
            search_exclude: getValueFromTarget("search_exclude", target, "boolean"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            param_allow: getValueFromTarget("param_allow", target, "boolean"),
            published_at: toSessionDate(getValueFromTarget("published_at", target, "string"), session.id)?.toISOString() ?? null,
            updated_by,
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
            author: getValueFromTarget<string | null>("author", target, "string")?.split(",") ?? null
        };
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name in postData) {
                continue
            }
            if (isLocaleTarget(item.attributes.name)) {
                continue
            }
            if (!postData.field) {
                postData.field = []
            }
            if (/tag_internal|tag_external/gm.test(item.attributes.name)) {
                continue
            }
            postData.field.push({
                code: item.attributes.name,
                value: item.value
            })
        }
        validateSlug(postData.slug, "post", { uuid });
        await hook["post/update"](postData);
        const localeUpdate = getLocaleUpdate(target, uuid);
        if (localeUpdate.length > 0) {
            await hook["locale/update"](localeUpdate);
        }
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Post {slug} updated successfully.", { slug: postData.slug })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the post: {error}", { error })
        );
        throw error;
    }
}
