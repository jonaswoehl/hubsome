class Create {
    constructor(code) {
      this.code = code;
      switch (code) {
        case 200:
            this.message = "Ok";
            break;
        case 403:
            this.message = "access to resource denied";
            break;
        case 404:
            this.message = "resource not found";
            break;
        case 503:
            this.message = "site is currently not available"
            break;
      }
    }
  }
  
  export {Create as Create}