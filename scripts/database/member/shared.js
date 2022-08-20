const defaultColumn = ["id", "uuid", "business_uuid", "gender_uuid", "first_name", "last_name", "email", "email_update", "active", "config", "created_at", "created_by", "updated_at", "updated_by"];

function extend(memberItem) {
    return new Promise(async function(resolve, reject) {
        try {
            markCustom(memberItem);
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