import * as advisor from "../advisor/index.js";
import * as business_has_resource from "../business_has_resource/index.js";
import * as country from "../country/index.js";
import { markField } from "../field/shared.js";
import * as member from "../member/index.js";
import * as membership from "../membership/index.js";
import * as order from "../order/index.js";
import * as api from "../api/index.js";
import * as tag from "../tag/index.js";

const database = {
    advisor,
    api,
    business_has_resource,
    country,
    member,
    membership,
    order,
    tag
}

async function extend(businessItem, options) {
    try {
        businessItem.country = businessItem.country_uuid ? await database.country.data.get(businessItem.country_uuid) : null;
        businessItem.membership = businessItem.membership ? await database.membership.data.get(businessItem.membership_uuid) : null;
        businessItem.contact = await database.business_has_resource.contact.getMember(businessItem.uuid);
        if (businessItem.contact) {
            for (const memberItem of businessItem.contact) {
                await database.member.shared.extend(memberItem, {
                    business: businessItem
                })
            }
        }
        businessItem.advisor = await database.business_has_resource.data.get(businessItem.uuid, "advisor");
        if (businessItem.advisor) {
            const result = [];
            for (const advisorUuid of businessItem.advisor) {
                const advisorData = await database.advisor.data.get(advisorUuid);
                await database.advisor.shared.extend(advisorData, {
                    business: businessItem
                })
                result.push(advisorData)
            }
            businessItem.advisor = result;
        }
        businessItem.tag = await database.business_has_resource.data.get(businessItem.uuid, "tag");
        if (businessItem.tag) {
            const result = [];
            for (const tagUuid of businessItem.tag) {
                const tagData = await database.tag.data.get(tagUuid);
                await database.tag.shared.extend(tagData);
                result.push(tagData)
            }
            businessItem.tag = result;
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
    extend
}