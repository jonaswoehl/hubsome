import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    const { resource_alias } = options;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { value: slugValidation } = target.find(function (item) {
            return item.attributes.name === "slug";
        });
        const { uuid } = options;
        const { slug } = getResourceByKey("page", "uuid", uuid);
        if (slugValidation !== slug) {
            throw `slug validation input ${slugValidation} not matching slug ${slug}`;
        }
        await hook["page/delete"](uuid, resource_alias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Seite ${slug} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Seite: ${error}.`
        );
        throw error;
    }
}
