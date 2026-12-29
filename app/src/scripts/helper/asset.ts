import type { HelperScope } from "@types";
import type { HelperOptions, Setting } from "@types";

import path from "path";
import fs from "fs";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { getInlineAssetUrl } from "@src/scripts/email/inline-asset.js";
import { getAssetVersion } from "@src/scripts/shared/asset-version.js";

export const scope: HelperScope = "shared";

export default function (subpath: string, options: HelperOptions): string {
    const setting = core.cache.core.get<Setting>("setting");
    const prefix =
        options.data.engine.identifier === "backend"
            ? setting.core.link.backend.namespace
            : "";
    // embedded in a mail - always an asset of the theme, in the mails of the backend as well
    if (options.hash.format === "cid") {
        return getInlineAssetUrl(subpath);
    }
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
    const url = `${setting.core.link.root.url ?? ""}/${prefix ? prefix + "/" : ""}${config.app.asset.directory}/${subpath}`;
    // the hash of its content - the browser keeps the asset under this url until it changes.
    // the frontend engine serves the assets of the active theme
    if (config.app.asset.cache === 0) {
        return url;
    }
    const version = getAssetVersion(options.data.engine.identifier === "backend" ? "backend" : "frontend", subpath);
    return version ? `${url}${url.includes("?") ? "&" : "?"}v=${version}` : url;
}
