const defaultColumn = ["id", "uuid", "gender_uuid", "title", "first_name", "last_name", "email", "business_uuid", "division_uuid", "email_update", "active", "config", "created_at", "created_by", "updated_at", "updated_by"];

function extend(advisorItem) {
    return new Promise(async function(resolve, reject) {
        try {
            markCustom(advisorItem);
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