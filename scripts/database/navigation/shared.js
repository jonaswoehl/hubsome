// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import * as navigationHasResource from "../navigation_has_resource/index.js";
import * as locale from "../../locale/index.js";
import * as shared from "../../shared/index.js";
const database = {
    navigationHasResource: navigationHasResource
}

function extend(navigationItem) {
    return new Promise(async function(resolve, reject) {
        try {
            navigationItem.section = await database.navigationHasResource.section.getSection(navigationItem.uuid);
            resolve(navigationItem)
        } catch(error) {
            reject(error)
        }
    })
}

  export {extend}