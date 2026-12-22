import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

/**
 * downloads what the instance keeps of a member, e.g. for a request under the GDPR (hook `member/export`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID; resource_alias?: ResourceIdentifier }, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const data = await hook["member/export"](options.uuid, options.resource_alias ?? null);
        client.execute("toggleLoadingOverlay", false);
        client.download(Buffer.from(JSON.stringify(data, null, 4), "utf-8"), `export-${options.uuid}.json`);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate("Error while exporting the data: {error}", { error: String(error) }));
        throw error;
    }
}
