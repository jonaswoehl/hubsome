import * as advisor from "../advisor/index.js";

const database = {
    advisor: advisor
}

function extend(divisionItem) {
    return new Promise(async function(resolve, reject) {
        try {
            divisionItem.advisor = await database.advisor.all.getByDivision(divisionItem.uuid);
            if (divisionItem.advisor !== null) {
                for (const advisorItem of divisionItem.advisor) {
                    await database.advisor.shared.extend(advisorItem, {
                        division: divisionItem
                    });
                }
            };
            resolve(divisionItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}