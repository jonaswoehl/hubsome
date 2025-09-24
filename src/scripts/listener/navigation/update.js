/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const navigationData = {
            uuid,
            type: "frontend",
            code: undefined,
            name: undefined,
            title: undefined,
            updated_by
        };
        const regexSection = /^section_.*?_.*?$/gm;
        for (const item of target) {
            if (item.attributes.name in navigationData) {
                navigationData[item.attributes.name] = item.value;
                continue;
            }
            if (!regexSection.test(item.attributes.name)) {
                continue;
            }
        }
        const targetSection = target.filter(function (item) {
            return /^section_/.test(item.attributes.name);
        });
        const sections = [];
        let step = 1;
        class Section {
            constructor() {
                this.uuid = null;
                this.title = null;
                this.subdivided = null;
                this.item = null;
                this.position = null;
            }
        }
        let position = 0;
        let sectionData = new Section();
        for (const item of targetSection) {
            const [prefix, uuid, type] = item.attributes.name.split("_");
            sectionData.uuid = uuid === "placeholder" ? null : uuid;
            switch (type) {
                case "page":
                    sectionData.item = item.value
                        ? item.value.split(",").map(function (item) {
                              const [uuid, resource] = item.split(":");
                              return {
                                  uuid,
                                  resource
                              };
                          })
                        : null;
                    break;
                case "subdivided":
                case "title":
                    sectionData[type] = item.value;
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
            `Navigation ${navigationData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        console.log(error)
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Navigation: ${error}`
        );
        client.execute("toggleLoadingOverlay", false);
    }
}
