class Create {
  constructor(code) {
    this.code = code;
    switch (code) {
      case 403:
        this.message = "access to resource denied";
        break;
      case 404:
        this.message = "resource not found";
        break;
    }
  }
}

export {Create as Create}