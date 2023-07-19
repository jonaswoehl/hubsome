import * as business from "../business/index.js";
import * as division from "../division/index.js";

const database = {
    business,
    division
}

async function extend(vacancyItem) {
    try {
        if (vacancyItem.business_uuid) {
            vacancyItem.business = await database.business.data.get(vacancyItem.business_uuid);
            await database.business.shared.extendResource(vacancyItem.business);
        }
        if (vacancyItem.division_uuid) {
            vacancyItem.division = await database.division.data.get(vacancyItem.division_uuid);
            await database.division.shared.extend(vacancyItem.division);
        }
        vacancyItem._resource = "vacancy";
        return vacancyItem
    } catch(error) {
        throw error
    }
}

export {
    extend
}