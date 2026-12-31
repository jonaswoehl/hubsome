class Status {
    code: number;
    message: string;
    type: string | undefined;
    constructor(
        code: number,
        message?: string | null,
        meta?: string | null,
        type?: string
    ) {
        this.code = code;
        switch (code) {
            case 200:
                this.message = message ?? "Ok";
                this.type = "success";
                break;
            case 400:
                this.message = message ?? "bad request";
                this.type = "error";
                break;
            case 403:
                this.message = message ?? "access to resource denied";
                this.type = "error";
                break;
            case 404:
                this.message = message ?? "resource not found";
                this.type = "error";
                break;
            case 503:
                this.message = message ?? "site is currently not available";
                this.type = "error";
                break;
            default:
                if (!message) {
                    throw "no status message provided";
                }
                this.message = message;
                this.type = type ?? undefined;
                break;
        }
        // a request for something that is not there is common - browsers asking for icons, bots probing
        // for known paths - so it gets a single line, the other statuses the whole object
        if (code === 404) {
            console.log(`[status] 404 ${meta ?? this.message}`);
            return;
        }
        console.log({
            ...this,
            meta
        });
    }
}

/**
 * a status that is an error a client reacts to: `reason` is stable (e.g. `not_found`, `project_locked`) and goes out as
 * the `code` of the answer, `message` is for people, `data` may say more (e.g. the current item of a conflict)
 */
class StatusError extends Status {
    reason: string;
    data?: unknown;
    constructor(code: number, reason: string, message: string, data?: unknown) {
        super(code, message, null, "error");
        this.reason = reason;
        if (data !== undefined) {
            this.data = data;
        }
    }
}

/**
 * converts any error to a StatusError
 */
function toStatus(error: unknown, codeForText = 422): StatusError {
    if (error instanceof StatusError) {
        return error;
    }
    if (error instanceof Status) {
        return new StatusError(error.code, "error", String(error.message ?? "error"));
    }
    if (typeof error === "string") {
        return new StatusError(codeForText, "error", error);
    }
    if (error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string" && !(error instanceof Error)) {
        const { code, message } = error as { code?: unknown; message: string };
        return new StatusError(422, typeof code === "string" ? code : "error", message);
    }
    return new StatusError(500, "error", "the request failed");
}

/**
 * the message of an error for a person, cut to `max` characters if given - an `Error` and a status carry it in
 * `message`, the hooks throw plain texts
 */
function getErrorMessage(error: unknown, max?: number): string {
    const message = typeof error === "object" && error !== null && "message" in error && error.message != null
        ? String(error.message)
        : String(error);
    return max === undefined ? message : message.slice(0, max);
}

export { Status, StatusError, getErrorMessage, toStatus };
