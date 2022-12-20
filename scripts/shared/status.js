class Create {
    constructor(code) {
      this.code = code;
      switch (code) {
        case 200:
            this.message = "Ok";
            this.type = "success";
            break;
        case 403:
            this.message = "access to resource denied";
            this.type = "error";
            break;
        case 404:
            this.message = "resource not found";
            this.type = "error";
            break;
        case 503:
            this.message = "site is currently not available";
            this.type = "error";
            break;
      }
    }
  }
  
  export {Create as Create}