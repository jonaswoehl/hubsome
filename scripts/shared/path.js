import path from "path";
import * as config from "../../config.js";


function makeAbsolute(pathRelative, fileType) {
    switch (fileType) {
        case "view":
            return path.join(config.app.root, "views", `${pathRelative}.hbs`)
    }
}

export {
    makeAbsolute
}