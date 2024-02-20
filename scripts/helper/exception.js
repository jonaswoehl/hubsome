import { Status } from "../shared/status.js"

export default function (code, message, options) {
    switch (arguments.length) {
        case 1:
            code = 404;
            message = undefined;
            options = arguments[0];
            break;
        case 2:
            code = 404;
            message = arguments[0];
            options = arguments[1];
            break;
    }
    throw new Status(code, message)
}