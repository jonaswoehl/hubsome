import * as businessHasResource from "../business_has_resource/index.js";
import * as country from "../country/index.js";
import * as membership from "../membership/index.js";

const database = {
    businessHasResource: businessHasResource,
    country: country,
    membership: membership
}

const defaultColumn = ["id", "uuid", "name", "alias", "street", "street_number", "postal_code", "city", "country_uuid", "reference_number", "membership_uuid", "email_update", "active", "created_at", "updated_at", "updated_by"];

function extendResource(businessItem) {
    return new Promise(async function(resolve, reject) {
        try {
            if (businessItem.country_uuid !== null) {
                businessItem.country = await database.country.data.get(businessItem.country_uuid);
            }
            if (businessItem.membership_uuid !== null) {
                businessItem.membership = await database.membership.data.get(businessItem.membership_uuid);
            }
            businessItem.contact = await database.businessHasResource.contact.getMember(businessItem.uuid);
            resolve(businessItem);
        } catch(error) {
            reject(error)
        }
    })
}

export {extendResource}