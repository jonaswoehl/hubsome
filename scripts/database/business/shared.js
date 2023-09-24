import * as advisor from "../advisor/index.js";
import * as businessHasResource from "../business_has_resource/index.js";
import * as country from "../country/index.js";
import { markField } from "../field/shared.js";
import * as member from "../member/index.js";
import * as membership from "../membership/index.js";

const database = {
    advisor: advisor,
    businessHasResource: businessHasResource,
    country: country,
    member: member,
    membership: membership
}

const defaultColumn = ["id", "uuid", "name", "alias", "street", "street_number", "postal_code", "city", "country_uuid", "reference_number", "membership_uuid", "email_update", "active", "created_at", "updated_at", "updated_by"];

function extendResource(businessItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            businessItem.country = businessItem.country_uuid !== null ? await database.country.data.get(businessItem.country_uuid) : null;
            businessItem.membership = businessItem.membership !== null ? await database.membership.data.get(businessItem.membership_uuid) : null;
            businessItem.contact = await database.businessHasResource.contact.getMember(businessItem.uuid);
            if (businessItem.contact !== null) {
                for (const memberItem of businessItem.contact) {
                    await database.member.shared.extend(memberItem, {
                        business: businessItem
                    })
                }
            }
            businessItem.advisor = await database.businessHasResource.advisor.getAdvisor(businessItem.uuid);
            if (businessItem.advisor) {
                for (const advisorItem of businessItem.advisor) {
                    await database.advisor.shared.extend(advisorItem, {
                        business: businessItem
                    })
                }
            }
            markField("business", businessItem);
            businessItem._resource = "business";
            resolve(businessItem);
        } catch(error) {
            reject(error)
        }
    })
}

export {extendResource}