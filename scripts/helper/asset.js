import path from "path";
import * as config from "../../config.js";

export default function(subpath, options) {
    let prefix = "";
    if (options.data.engine.identifier === "backend") {
        prefix = "/backend"
    }
    // called for backend route
    return `${prefix}/${path.join(config.app.asset.directory, subpath)}`
}
