import { getResourceByKey } from "../../core/cache/core.js";
import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { name } = getResourceByKey("business", "uuid", uuid);
        const { value: nameValidation } = target.find(function(item) {
            return item.attributes.name === "name"
        })
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching name ${name}`
        }
        await hook["business/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Unternehmen ${name} erfolgreich gelöscht.`);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler beim Löschen des Unternehmens: ${error}.`);
        console.log(error)
    }
}