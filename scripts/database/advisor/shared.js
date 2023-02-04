import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as gender from "../gender/index.js";

const database = {
  business: business,
  division: division,
  gender: gender
}

const defaultColumn = ["id", "uuid", "gender_uuid", "title", "first_name", "last_name", "email", "business_uuid", "division_uuid", "email_update", "active", "config", "created_at", "created_by", "updated_at", "updated_by"];

function extend(advisorItem, options) {
    return new Promise(async function(resolve, reject) {
        try {
            markCustom(advisorItem);
            if (options !== undefined && "business" in options) {
                advisorItem.business = options.business
            } else {
                advisorItem.business = advisorItem.business_uuid !== null ? await database.business.data.get(advisorItem.buiness_uuid) : null;
                if (advisorItem.business !== null) {
                    await database.business.shared.extendResource(advisorItem.business)
                }
            }
            if (options !== undefined && "division" in options) {
              advisorItem.division = options.division;
            } else {
              advisorItem.division = advisorItem.division_uuid !== null ? await database.division.data.get(advisorItem.division_uuid) : null;
              if (advisorItem.division !== null) {
                await database.division.shared.extend(advisorItem.division);
              }
            }
            advisorItem.gender = advisorItem.gender_uuid !== null ? await database.gender.data.get(advisorItem.gender_uuid) : null;
            resolve(advisorItem)
        } catch(error) {
            reject(error)
        }
    })
}

function markCustom(advisorItem) {
    advisorItem.custom = [];
    Object.keys(advisorItem).forEach(function(item) {
      if (item !== "custom" && defaultColumn.some(function(defaultColumnItem) {
        return defaultColumnItem == item
      }) == false) {
        advisorItem.custom.push(item)
      }
    })
}

export {defaultColumn, extend}