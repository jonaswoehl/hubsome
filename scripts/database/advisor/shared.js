import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as gender from "../gender/index.js";
import { markField } from "../field/shared.js";
import { decrypt } from "../../shared/password.js";

const database = {
    business: business,
    division: division,
    gender: gender
};

const defaultColumn = [
    "id",
    "uuid",
    "gender_uuid",
    "title",
    "first_name",
    "last_name",
    "email",
    "business_uuid",
    "division_uuid",
    "email_update",
    "active",
    "config",
    "created_at",
    "created_by",
    "updated_at",
    "updated_by"
];

async function extend(advisorItem, options) {
    try {
        if (advisorItem.password) {
            advisorItem.password = decrypt(advisorItem.password);
        }
        markCustom(advisorItem);
        if (advisorItem.config) {
            advisorItem.config = JSON.parse(advisorItem.config);
        }
        if (options?.business) {
            advisorItem.business = options.business;
        } else {
            advisorItem.business = advisorItem.business_uuid
                ? await database.business.data.get(advisorItem.business_uuid)
                : null;
            if (advisorItem.business) {
                await database.business.shared.extend(advisorItem.business);
            }
        }
        if (options?.division) {
            advisorItem.division = options.division;
        } else {
            advisorItem.division = advisorItem.division_uuid
                ? await database.division.data.get(advisorItem.division_uuid)
                : null;
            if (advisorItem.division) {
                await database.division.shared.extend(advisorItem.division, {
                    advisor: advisorItem
                });
            }
        }
        advisorItem.gender = advisorItem.gender_uuid
            ? await database.gender.data.get(advisorItem.gender_uuid)
            : null;
        markField("advisor", advisorItem);
        advisorItem._resource = "advisor";
        return advisorItem;
    } catch (error) {
        throw error;
    }
}

function markCustom(advisorItem) {
    advisorItem.custom = [];
    Object.keys(advisorItem).forEach(function (item) {
        if (
            item !== "custom" &&
            defaultColumn.some(function (defaultColumnItem) {
                return defaultColumnItem == item;
            }) == false
        ) {
            advisorItem.custom.push(item);
        }
    });
}

export { defaultColumn, extend };
