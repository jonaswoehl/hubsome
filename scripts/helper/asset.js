import path from "path";
import * as config from "../../config.js";
import fs from "fs";
import * as core from "../core/index.js";

/**
 *
 * @param {string} subpath
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string}
 */
export default function (subpath, options) {
    /** @type {import("@hubsome/types").Setting} */
    const setting = core.cache.core.get("setting");
    const prefix =
        options.data.engine.identifier === "backend" ? setting.core.link.backend.namespace : "";
    if (options.hash.format) {
        const themeActive = core.cache.theme.get("data");
        switch (options.hash.format) {
            case "base64":
                const regexFileExtension = /\.(?<extension>[^.]+)$/gm;
                const fileExtension =
                    subpath.match(regexFileExtension)?.groups?.extension ?? "";
                let fileType = "";
                switch (fileExtension) {
                    case "jpg":
                    case "jpeg":
                    case "png":
                    case "svg":
                        fileType = "image";
                        break;
                    default:
                        fileType = "application";
                        break;
                }
                return `data:${options.hash.data_string ?? `${fileType}/${fileExtension}`};base64, ${fs.readFileSync(
                    path.join(
                        themeActive.file.path_absolute,
                        "assets",
                        subpath
                    ),
                    {
                        encoding: "base64"
                    }
                )}`;
        }
    }
    // called for backend route
    return `${setting.core.link.root.url ?? ""}/${prefix ? prefix + "/" : ""}${config.app.asset.directory}/${subpath}`;
}
