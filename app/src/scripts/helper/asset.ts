import type { HelperOptions, Setting } from "@types";

import path from "path";
import fs from "fs";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";

export default function (subpath: string, options: HelperOptions): string {
    const setting = core.cache.core.get<Setting>("setting");
    const prefix =
        options.data.engine.identifier === "backend"
            ? setting.core.link.backend.namespace
            : "";
    if (options.hash.format) {
        const themeActive = core.cache.theme.get("data");
        if (!themeActive) {
            throw "no active theme found";
        }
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
