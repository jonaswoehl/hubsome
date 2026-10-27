import type { Context, ListenerTarget, NavigationUpdate, Resource, ResourceUUID, SectionInsert, SectionNavigationUpdate, Site } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const navigationData: NavigationUpdate = {
            uuid,
            type: "frontend",
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            title: getValueFromTarget("title", target, "string"),
            updated_by
        };
        const targetSection = target.filter((item) => {
            if (!item.attributes.name) {
                return false
            }
            return /^section_/.test(item.attributes.name);
        });
        const sections: SectionNavigationUpdate[] = [];
        let step = 1;
        class Section implements SectionNavigationUpdate {
            uuid: ResourceUUID;
            title: string;
            subdivided: boolean;
            position: number;
            item: {
                uuid: ResourceUUID;
                resource: "page" | "post";
            }[] | null;
            created_by: ResourceUUID;
            constructor() {
                this.uuid = "";
                this.title = "";
                this.subdivided = false;
                this.item = null;
                this.position = 0;
                this.created_by = updated_by;
            }
        }
        let position = 0;
        let sectionData = new Section();
        for (const item of targetSection) {
            if (!item.attributes.name) {
                continue
            }
            const [uuid, type] = item.attributes.name.split("_");
            if (uuid && uuid !== "placeholder") {
                sectionData.uuid = uuid
            };
            switch (type) {
                case "page":
                    if (typeof item.value !== "string") {
                        break
                    }
                    sectionData.item = item.value
                        ? item.value.split(",").map(function (item) {
                            const [uuid, resource] = item.split(":");
                            if (!uuid) {
                                throw "can not determine uuid"
                            }
                            if (!resource) {
                                throw "can not determine resource"
                            }
                            if (resource !== "page" && resource !== "post") {
                                throw `invalid resource ${resource}, only page and post are allowed`
                            }
                            return {
                                uuid,
                                resource
                            };
                        })
                        : null;
                    break;
                case "subdivided":
                    if (typeof item.value !== "boolean") {
                        throw `item value must be of type boolean but is ${typeof item.value}`
                    }
                    sectionData.subdivided = item.value;
                    break;
                case "title":
                    if (typeof item.value !== "string") {
                        throw `item value must be of type string but is ${typeof item.value}`
                    }
                    sectionData.title = item.value;
                    break;
            }
            if (step % 3 === 0) {
                sectionData.position = position;
                position++;
                sections.push(sectionData);
                sectionData = new Section();
                step = 1;
                continue;
            }
            step++;
        }
        navigationData.section = sections.length > 0 ? sections : null;
        await hook["navigation/update"](navigationData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Navigation {name} updated successfully.", { name: navigationData.name })
        );
    } catch (error) {
        console.log(error)
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the navigation: {error}", { error })
        );
        client.execute("toggleLoadingOverlay", false);
    }
}
