import { Init } from "../../../database/setting/core/link.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const linkData = new Init();
        class Collection {
            constructor() {
                this.tag_uuid = null;
                this.slug = null;
                this.default = false;
            }
        }
        let collectionItem = new Collection();
        for (const item of target) {
            switch (item.attributes.name) {
                case "root_name":
                    linkData.root.name = item.value;
                    break;
                case "root_url":
                    linkData.root.url = item.value;
                    break;
                case "collection_default_post_slug":
                    const index = linkData.collection.findIndex(
                        function (item) {
                            return item.default && item.type === "post";
                        }
                    );
                    collectionItem = new Collection();
                    collectionItem.slug = item.value;
                    collectionItem.type = "post";
                    collectionItem.default = true;
                    delete collectionItem.tag_uuid;
                    linkData.collection[index] = collectionItem;
                    collectionItem = new Collection();
                    break;
                default:
                    switch (item.type) {
                        case "text":
                            collectionItem.slug = item.value;
                            break;
                        case "select-one":
                            if (!collectionItem.slug) {
                                continue;
                            }
                            collectionItem.tag_uuid = item.value;
                            linkData.collection.push(collectionItem);
                            collectionItem = new Collection();
                            break;
                    }
                    break;
            }
        }
        await hook["setting/core/update-link"](linkData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            "Einstellungen erfolgreich aktualisiert."
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Fehler beim Aktualisieren der Einstellungen: ${error}`
        );
    }
}
