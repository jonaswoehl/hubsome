import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { slug } = getResourceByKey("collection", "uuid", uuid);
        const { value: slugValidation } = target.find(function (item) {
            return item.attributes.name === "slug";
        });
        if (slugValidation !== slug) {
            throw `slug validation input ${slugValidation} not matching name ${slug}`;
        }
        await hook["collection/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Collection ${slug} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Collection: ${error}.`
        );
    }
}
