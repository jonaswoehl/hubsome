import * as business from "../business/index.js";
import * as event from "../event/index.js";
import * as gender from "../gender/index.js";
import * as membership from "../membership/index.js";
const database = {
    business: business,
    event: event,
    gender: gender,
    membership: membership
}

const defaultColumn = ["id", "uuid", "business_uuid", "gender_uuid", "first_name", "last_name", "email", "email_update", "active", "config", "created_at", "created_by", "updated_at", "updated_by"];

function extend(memberItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            markCustom(memberItem);
            if (options !== undefined && "business" in options) {
                memberItem.business = {...options.business}
            } else {
                memberItem.business = memberItem.business_uuid !== null ? await database.business.data.get(memberItem.business_uuid) : null;
                if (memberItem.business !== null) {
                    await database.business.shared.extendResource(memberItem.business)
                }
            }
            // memberItem.membership = memberItem.membership_uuid !== null ? await database.membership.data.get(memberItem.membership_uuid) : null;
            memberItem.event = await database.event.data.getByResource("member", memberItem.uuid);
            memberItem.gender = memberItem.gender_uuid !== null ? await database.gender.data.get(memberItem.gender_uuid) : null;
            memberItem._resource = "member";
            resolve(memberItem)
        } catch(error) {
            reject(error)
        }
    })
}

function markCustom(memberItem) {
    memberItem.custom = [];
    Object.keys(memberItem).forEach(function(item) {
      if (item !== "custom" && defaultColumn.some(function(defaultColumnItem) {
        return defaultColumnItem == item
      }) == false) {
        memberItem.custom.push(item)
      }
    })
}

export {defaultColumn, extend}