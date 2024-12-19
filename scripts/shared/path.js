import path from "path";
import * as config from "../../config.js";

/**
 * converts a relative file system path to an absolute one
 * @param {string} pathRelative a relative file system path
 * @param {"view"} fileType 
 * @returns {string} the absolute file system path
 */
function makeAbsolute(pathRelative, fileType) {
    switch (fileType) {
        case "view":
            return path.join(config.app.root, "views", `${pathRelative}.hbs`)
    }
}

export {
    makeAbsolute
}