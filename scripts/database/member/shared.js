import * as business from "../business/index.js";
import * as gender from "../gender/index.js";
const database = {
    business: business,
    gender: gender
}

const defaultColumn = ["id", "uuid", "business_uuid", "gender_uuid", "first_name", "last_name", "email", "email_update", "active", "config", "created_at", "created_by", "updated_at", "updated_by"];

function extend(memberItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            markCustom(memberItem);
            console.log(options)
            if (options !== undefined && "business" in options) {
                memberItem.business = {...options.business}
            } else {
                memberItem.business = memberItem.business_uuid !== null ? await database.business.data.get(memberItem.business_uuid) : null;
                if (memberItem.business !== null) {
                    await database.business.shared.extendResource(memberItem.business)
                }
            }
            memberItem.gender = memberItem.gender_uuid !== null ? await database.gender.data.get(memberItem.gender_uuid) : null;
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