import { Status } from "../shared/status.js"

export default function (code, message, options) {
    if (arguments.length === 2) {
        code = 404;
        message = arguments[0];
        options = arguments[1];
    }
    throw new Status(code, message)
}