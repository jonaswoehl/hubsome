import url from "url";
import path from "path";
import * as config from "../../config.js";
import * as shared from "../../scripts/shared/index.js";

export default function(subpath, options) {
  // called for backend route
  return url.resolve("/", path.join(config.app.asset.directory, subpath));
}
