import type { API, APIUpdate, Context, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates an api key, e.g. from the resource list: the copy gets the name with the addition "(Copy)" - along with
 * the description, the rate limit, the member it acts for, the permissions and settings (config) and the entities it
 * is scoped to. the access tokens are not copied: the copy is created the normal way (`api/create`), which creates
 * none, so it needs a token of its own. the copy is inactive, so it does not grant access unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const api = core.cache.core.getResourceByKey<API>("api", "uuid", options.uuid);
        if (!api) {
            throw `api with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const name = locale.translate("{title} (Copy)", { title: api.name }).slice(0, 255);
        const apiCreated = await hook["api/create"]({ name, created_by: issuer });
        const apiData: APIUpdate = {
            uuid: apiCreated.uuid,
            name,
            description: api.description,
            rate_limit: api.rate_limit,
            resource: api.resource,
            resource_uuid: api.resource_uuid,
            config: structuredClone(api.config),
            active: false,
            updated_by: issuer
        };
        // the entities the key is scoped to, of the default and the custom resources
        for (const { code } of database.api.shared.getExtendableResources()) {
            const item = (api as unknown as Record<string, unknown>)[code];
            apiData[code] = Array.isArray(item) ? item.map(({ uuid }: { uuid: ResourceUUID }) => uuid) : null;
        }
        await hook["api/update"](apiData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("API {name} duplicated as {copy}.", { name: api.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the API: {error}", { error })
        );
        throw error;
    }
}
