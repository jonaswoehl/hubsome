import { Init } from "../../../database/setting/core/brand.js";

export default async function (target, options, utility) {
    try {
        const brandData = new Init();
        for (const item of target) {
            switch (item.attributes.name) {
                case "business":
                    brandData.business.uuid = item.value;
                    break;
            }
        }
        
    } catch(error) {
        throw error
    }
}