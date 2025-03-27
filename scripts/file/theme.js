import AdmZip from "adm-zip";

/**
 *
 * @param {Buffer} buffer
 * @returns {import("@hubsome/types").ThemeConfig}
 */
function getConfig(buffer) {
    const zip = new AdmZip(buffer);
    const zipEntries = zip.getEntries();
    let configIndex = zipEntries.findIndex(function (item) {
        return item.entryName == "config.json" && item.name == "config.json";
    });
    if (!configIndex) {
        configIndex = zipEntries.findIndex(function (item) {
            return (
                item.name == "config.json" &&
                item.entryName == zipEntries[0].entryName + "config.json"
            );
        });
    }
    if (!configIndex) {
        throw "no config found";
    }
    return JSON.parse(zipEntries[configIndex].getData().toString("utf8"));
}

export { getConfig };
