import path from "path";
import * as config from "../../config.js";
import fs from "fs";
import * as core from "../core/index.js";

export default function(subpath, options) {
    const prefix = options.data.engine.identifier === "backend" ? "/backend" : "";
    if (options.hash.format) {
        const themeActive = core.cache.theme.get("data");
        switch (options.hash.format) {
            case "base64":
                return `data:image/${subpath.replace(/(?=\.).*$/gm, "").slice(1)};base64, ${fs.readFileSync(path.join(themeActive.file.path_absolute, "assets", subpath), {
                    encoding: "base64"
                })}`;
        }
    }
    // called for backend route
    return `${prefix}/${config.app.asset.directory}/${subpath}`
}
