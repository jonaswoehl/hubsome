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
}

export {typeValid, extend, groupByType}