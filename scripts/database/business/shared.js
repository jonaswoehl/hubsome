import * as country from "../country/index.js";

const database = {
    country: country
}

const defaultColumn = ["id", "uuid", "name", "alias", "street", "street_number", "postal_code", "city", "country_uuid", "reference_number", "membership_uuid", "email_update", "active", "created_at", "updated_at", "updated_by"];

function extend(businessItem) {
    return new Promise(async function(resolve, reject) {
        try {
            if (businessItem.country_uuid !== null) {
                businessItem.country = await database.country.data.get(businessItem.country_uuid);
            }
            resolve(businessItem);
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}