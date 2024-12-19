import AdmZip from "adm-zip";

/**
 * 
 * @param {Buffer} buffer 
 * @returns {import("@hubsome/types").ThemeConfig}
 */
function getConfig(buffer) {
    return new Promise(function (resolve, reject) {
        try {
            let zip;
            try {
                zip = new AdmZip(buffer);
            } catch (error) {
                throw "error initializing the zip object: " + error
            }
            let zipEntries = zip.getEntries();
            let configIndex = zipEntries.findIndex(function (item) {
                return item.entryName == "config.json" && item.name == "config.json"
            });
            if (configIndex == -1) {
                configIndex = zipEntries.findIndex(function (item) {
                    return item.name == "config.json" && item.entryName == (zipEntries[0].entryName + "config.json")
                })
            }
            if (configIndex !== -1) {
                let config = JSON.parse(zipEntries[configIndex].getData().toString("utf8"));
                resolve(config)
            } else {
                throw "no config found"
            }
        } catch (error) {
            reject(error)
        }
    })
}

export { 
    getConfig
}