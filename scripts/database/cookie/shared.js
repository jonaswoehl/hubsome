import * as business from "../business/index.js";
const database = {
    business: business
}

const typeValid = [
    {
        uuid: "essential",
        name: "Essentiell"
    },
    {
        uuid: "functional",
        name: "Funktionell"
    },
    {
        uuid: "performance",
        name: "Leistung"
    },
    {
        uuid: "marketing",
        name: "Marketing"
    }
];

function extend(cookieItem) {
    return new Promise(async function(resolve, reject) {
        try {
            if (cookieItem.business_uuid !== null) {
                cookieItem.business = await database.business.data.get(cookieItem.business_uuid);                
            }
            resolve(cookieItem)
        } catch(error) {
            reject(error)
        }
    })
}

function groupByType(cookieAll) {
    try {
        if (Array.isArray(cookieAll)) {
            const sorted = {};
            typeValid.forEach(function(typeItem) {
                sorted[typeItem.uuid] = null;
            });
            cookieAll.forEach(function(cookieItem) {
                if (sorted[cookieItem.type] === null) {
                    sorted[cookieItem.type] = [];
                }
                sorted[cookieItem.type].push(cookieItem);
            })
            return sorted            
        } else {
            throw `database.cookie.shared.groupByType expects input of type "array"`
        }
    } catch(error) {
        console.log(`error in scripts.database.cookie.shared.groupByType: ${error}`)
        return null
    }
}

export {typeValid, extend, groupByType}