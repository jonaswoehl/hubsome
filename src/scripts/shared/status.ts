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
        console.log({
            ...this,
            meta
        });
    }
}

export { Status };
