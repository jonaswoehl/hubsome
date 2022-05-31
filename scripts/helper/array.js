module.exports = function(array, method, options) {
  try {
    switch(method) {
      case "length":
        if (Array.isArray(array)) {
          return array.length
        } else {
          throw "input is no array"
        }
        break;
    }
  } catch(error) {
    return error
  }
}
