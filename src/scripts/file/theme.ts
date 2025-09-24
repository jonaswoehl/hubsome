import type { ThemeConfig } from "@types";

import AdmZip from "adm-zip";

/**
 * extracts the theme config information from a theme .zip archive
 */
export function getConfig(buffer: Buffer): ThemeConfig {
    const zip = new AdmZip(buffer);
    const zipEntries = zip.getEntries();
    let configIndex = zipEntries.findIndex(function (item) {
        return item.entryName == "config.json" && item.name == "config.json";
    });
    if (!configIndex) {
        configIndex = zipEntries.findIndex(function (item) {
            return (
                item.name == "config.json" &&
                item.entryName == zipEntries[0]?.entryName + "config.json"
            );
        });
    }
    if (!configIndex || !zipEntries[configIndex]) {
        throw "no config found";
    }
    const config = JSON.parse(
        zipEntries[configIndex]?.getData().toString("utf8") ?? ""
    );
    if (!config) {
        throw "can not find config";
    }
    return config;
}
