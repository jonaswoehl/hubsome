import * as advisor from "../advisor/index.js";

const database = {
    advisor: advisor
};

async function extend(divisionItem, options) {
    try {
        divisionItem.advisor = await database.advisor.all.getByDivision(
            divisionItem.uuid
        );
        if (!options?.advisor) {
            if (divisionItem.advisor) {
                for (const advisorItem of divisionItem.advisor) {
                    await database.advisor.shared.extend(advisorItem, {
                        division: divisionItem
                    });
                }
            }
        }
        divisionItem._resource = "division";
        return divisionItem;
    } catch (error) {
        throw error;
    }
}

export { extend };
