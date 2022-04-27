function Create(code) {
  this.code = code;
  switch (code) {
    case 404:
      this.message = "resource not found"
      break;
  }
}

module.exports = {
  Create: Create
}
