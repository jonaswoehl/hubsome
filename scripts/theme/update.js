import AdmZip from "adm-zip";
const regexMacOSSystemFiles = /^__MACOSX\//gm;

function validate(buffer) {
    let zip;
    try {
        zip = new AdmZip(buffer);
    } catch (error) {
        throw `error initializing the zip: ${error}`
    }
    const regexNestedElement = /^.*\//gm;
    const zipEntries = zip.getEntries().filter(function(item) {
        return !regexNestedElement.test(item.entryName) && !regexMacOSSystemFiles.test(item.entryName)
    });
    // validating the theme contents
    try {
        // config.json
        if (!zipEntries.some(hasConfigJson)) {
            throw "theme is missing config.json";
        }
        function hasConfigJson(item, index) {
            return item.name === "config.json"
        }
        // views directory
        const regexViews = /^views\//gm;
        if (!zipEntries.some(function (item) {
            return item.isDirectory && regexViews.test(item.entryName)
        })) {
            throw "no views directory found";
        }
        // layouts directory
        const regexLayouts = /^views\/layouts\//gm;
        if (!zipEntries.some(function (item) {
            return item.isDirectory && regexLayouts.test(item.entryName)
        })) {
            throw "no layouts directory found";
        }
        return true
    } catch (error) {
        throw error
    }
}

function getConfig(buffer) {
    try {
        let zip;
        try {
            zip = new AdmZip(buffer);
        } catch (error) {
            throw `error initializing the zip: ${error}`
        }
        const zipEntries = zip.getEntries();
        let zipConfigEntry = zipEntries.find(function (item) {
            return item.entryName == "config.json" && item.name == "config.json"
        });
        if (!zipConfigEntry) {
            zipConfigEntry = zipEntries.find(function (item) {
                return item.name == "config.json" && item.entryName == (zipEntries[0].entryName + "config.json")
            })
        }
        if (!zipConfigEntry) {
            throw "no config file found"
        }
        return JSON.parse(zipConfigEntry.getData().toString("utf8"));
    } catch (error) {
        throw error
    }
}

function sanitize(buffer) {
    return new Promise(function(resolve, reject) {
        const zipUpdated = new AdmZip();
        const zip = new AdmZip(buffer);
        let isMacOSFile = false;
        for (const item of zip.getEntries()) {
            if (!regexMacOSSystemFiles.test(item.entryName)) {
                continue
            }
            zip.deleteFile(item);
            isMacOSFile = true;
        }
        if (isMacOSFile) {
            for (const item of zip.getEntries()) {
                const fileContent = zip.readAsText(item.entryName);
                const fileNameUpdated = item.entryName.replace(/^.*?\//gm, "");
                zipUpdated.addFile(fileNameUpdated, fileContent)
            }
        }
        zipUpdated.toBuffer(function(bufferUpdated) {
            resolve(bufferUpdated)
        }, function(error) {
            reject(error)
        })
    })
}

export {
    validate,
    getConfig,
    sanitize
}