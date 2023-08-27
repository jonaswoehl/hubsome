import hook from "../../hook/index.js";
import { getResourceByKey } from "../../core/cache/core.js";

export default async function (target, options, utility) {
    const { client } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        console.log(target)
        console.log(options)
        const { value: titleValidation } = target.find(function(item) {
            return item.attributes.name === "title"
        });
        const { uuid } = options;
        const { title } = getResourceByKey("vacancy", "uuid", uuid);
        if (titleValidation !== title) {
            throw `title validation input ${titleValidation} not matching title ${title}`
        }
        await hook["vacancy/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Stellenausschreibung ${title} erfolgreich gelöscht.`);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler beim Löschen der Stellenausschreibung: ${error}`);
        throw error
    }
}