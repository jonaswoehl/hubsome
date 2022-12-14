import url from "url";
import path from "path";
import * as config from "../../config.js";
import * as shared from "../../scripts/shared/index.js";

export default function(subpath, options) {
  let prefix = "";
    // regex to evaluate, wether the helper was called from the backend or the frontend
    const regexTheme = /content\/themes/g;
    if (options && "data" in options && "root" in options.data && ("themePath" in options.data.root === false || "exphbs" in options.data && "exphbs" in options.data && regexTheme.test(options.data.exphbs.filePath) == true)) {
      prefix = "/backend"
    }
  // called for backend route
  return url.resolve(prefix + "/", path.join(config.app.asset.directory, subpath));
}
