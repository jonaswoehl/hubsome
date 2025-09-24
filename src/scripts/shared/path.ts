import path from "path";

import * as config from "@src/config.js";

/**
 * converts a relative file system path to an absolute one
 */
export function makeAbsolute(pathRelative: string, fileType: "view"): string {
    switch (fileType) {
        case "view":
            return path.join(config.app.root, "views", `${pathRelative}.hbs`);
    }
}
