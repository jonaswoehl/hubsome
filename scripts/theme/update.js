import AdmZip from "adm-zip";
const regexMacOSSystemFiles = /^__MACOSX\//gm;

/**
 * checks if a theme buffer is valid and contains the mandatory contents
 * @param {Buffer} buffer
 */
function validate(buffer) {
    let zip;
    try {
        zip = new AdmZip(buffer);
    } catch (error) {
        throw `error initializing the zip: ${error}`;
    }
    const regexNestedElement = /^.*\//gm;
    const zipEntries = zip.getEntries().filter(function (item) {
        return (
            !regexNestedElement.test(item.entryName) &&
            !regexMacOSSystemFiles.test(item.entryName)
        );
    });
    // validating the theme contents
    try {
        // config.json
        if (!zipEntries.some(hasConfigJson)) {
            throw "theme is missing config.json";
        }
        function hasConfigJson(item, index) {
            return item.name === "config.json";
        }
        // views directory
        const regexViews = /^views\//gm;
        if (
            !zipEntries.some(function (item) {
                return regexViews.test(item.entryName);
            })
        ) {
            throw "no views directory found";
        }
        // layouts directory
        const regexLayouts = /^views\/layouts\//gm;
        if (
            !zipEntries.some(function (item) {
                return regexLayouts.test(item.entryName);
            })
        ) {
            throw "no layouts directory found";
        }
    } catch (error) {
        throw error;
    }
}

/**
 * extracts the themes config.json content from a theme buffer
 * @param {Buffer} buffer the theme buffer
 * @returns {import("@hubsome/types").ThemeConfig} the theme config
 */
function getConfig(buffer) {
    try {
        let zip;
        try {
            zip = new AdmZip(buffer);
        } catch (error) {
            throw `error initializing the zip: ${error}`;
        }
        const zipEntries = zip.getEntries();
        let zipConfigEntry = zipEntries.find(function (item) {
            return (
                item.entryName == "config.json" && item.name == "config.json"
            );
        });
        if (!zipConfigEntry) {
            zipConfigEntry = zipEntries.find(function (item) {
                return (
                    item.name == "config.json" &&
                    item.entryName == zipEntries[0].entryName + "config.json"
                );
            });
        }
        if (!zipConfigEntry) {
            throw "no config file found";
        }
        return JSON.parse(zipConfigEntry.getData().toString("utf8"));
    } catch (error) {
        throw error;
    }
}

/**
 * sanitizes a theme buffer with e.g. hidden directories inside; necessary e.g. for archives created on mac os
 * @param {Buffer} buffer
 * @returns {Promise<Buffer>} the sanitized theme buffer
 */
function sanitize(buffer) {
    return new Promise(function (resolve, reject) {
        const zipUpdated = new AdmZip();
        const zip = new AdmZip(buffer);
        let isMacOSFile = false;
        for (const item of zip.getEntries()) {
            if (!regexMacOSSystemFiles.test(item.entryName)) {
                continue;
            }
            zip.deleteFile(item);
            isMacOSFile = true;
        }
        if (isMacOSFile) {
            for (const item of zip.getEntries()) {
                const fileContent = zip.readFile(item.entryName);
                if (!fileContent) {
                    throw `can not read file content for entry ${item.entryName}`;
                }
                const fileNameUpdated = item.entryName.replace(/^.*?\//gm, "");
                zipUpdated.addFile(fileNameUpdated, fileContent);
            }
        }
        (isMacOSFile ? zipUpdated : zip).toBuffer(
            function (bufferUpdated) {
                resolve(bufferUpdated);
            },
            function (error) {
                reject(error);
            }
        );
    });
}

export { validate, getConfig, sanitize };
