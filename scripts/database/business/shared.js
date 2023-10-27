import * as advisor from "../advisor/index.js";
import * as businessHasResource from "../business_has_resource/index.js";
import * as country from "../country/index.js";
import { markField } from "../field/shared.js";
import * as member from "../member/index.js";
import * as membership from "../membership/index.js";
import * as order from "../order/index.js";
import * as api from "../api/index.js";
import { business } from "../index.js";

const database = {
    advisor,
    api,
    businessHasResource,
    country,
    member,
    membership,
    order
}

const defaultColumn = ["id", "uuid", "name", "alias", "street", "street_number", "postal_code", "city", "country_uuid", "reference_number", "membership_uuid", "email_update", "active", "created_at", "updated_at", "updated_by"];

async function extendResource(businessItem, options) {
    try {
        businessItem.country = businessItem.country_uuid ? await database.country.data.get(businessItem.country_uuid) : null;
        businessItem.membership = businessItem.membership ? await database.membership.data.get(businessItem.membership_uuid) : null;
        businessItem.contact = await database.businessHasResource.contact.getMember(businessItem.uuid);
        if (businessItem.contact) {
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
        businessItem.order = await database.order.all.getByResource("business", businessItem.uuid);
        if (businessItem.order) {
            for (const order of businessItem.order) {
                await database.order.shared.extend(order);
                businessItem.order.push(order);
            }
        }
        businessItem.api = await database.api.all.getByResource("business", businessItem.uuid);
        if (businessItem.api) {
            for (const apiItem of businessItem.api) {
                await database.api.shared.extend(apiItem)
                const orderViaAPI = await database.order.all.getByResource("api", apiItem.uuid);
                if (!orderViaAPI) {
                    continue
                }
                if (!businessItem.order) {
                    businessItem.order = [];
                }
                for (const order of orderViaAPI) {
                    await database.order.shared.extend(order);
                    businessItem.order.push(order)
                }
            }
        }
        markField("business", businessItem);
        businessItem._resource = "business";
        return businessItem
    } catch(error) {
        throw error
    }
}

export {
    extendResource
}