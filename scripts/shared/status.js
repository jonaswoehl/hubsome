class Status {
    /**
     *
     * @param {number} code
     * @param {string} [mesage]
     * @param {string | number} [meta]
     */
    constructor(code, mesage, meta) {
        this.code = code;
        switch (code) {
            case 200:
                this.message = mesage ?? "Ok";
                this.type = "success";
                break;
            case 400:
                this.message = mesage ?? "bad request";
                this.type = "error";
                break;
            case 403:
                this.message = mesage ?? "access to resource denied";
                this.type = "error";
                break;
            case 404:
                this.message = mesage ?? "resource not found";
                this.type = "error";
                break;
            case 503:
                this.message = mesage ?? "site is currently not available";
                this.type = "error";
                break;
        }
        console.log({
            ...this,
            meta
        });
    }
}

export { Status };
