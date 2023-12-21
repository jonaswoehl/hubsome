import { get } from "../../database/section/data.js";
const database = {
    section: {
        data: {
            get
        }
    }
}

export default async function (sectionUuid) {
    const sectionData = await database.section.data.get(sectionUuid);
    return sectionData ? true : false
}