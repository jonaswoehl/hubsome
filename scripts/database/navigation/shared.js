import * as navigation_has_resource from "../navigation_has_resource/index.js";
import * as section from "../section/index.js";
const database = {
    section,
    navigation_has_resource
}

async function extend(navigationItem) {
    try {
        navigationItem.section = await database.navigation_has_resource.section.getSectionUuid(navigationItem.uuid);
        if (navigationItem.section) {
            const sections = [];
            for (const uuid of navigationItem.section) {
                const sectionData = await database.section.data.get(uuid);
                await database.section.shared.extend(sectionData);
                sections.push(sectionData)
            }
            navigationItem.section = sections;
        }
        navigationItem._resource = "navigation";
        return navigationItem
    } catch(error) {
        throw error
    }
}

export {
    extend
}