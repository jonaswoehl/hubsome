export default function(array, method, options) {
  try {
    switch(method) {
      case "length":
        if (Array.isArray(array)) {
          return array.length
        } else {
          return 0
          throw "input is no array"
        }
        break;
      case "some":
        if (Array.isArray(array)) {
          return array.some(function(item) {
            return item == options.hash.match
          })
        }
        break;
      case "findIndex":
        if (Array.isArray(array)) {
          return array.findIndex(function(item) {
            return item == options.hash.match
          })
        }
        break;
      case "includes":
        if (Array.isArray(array)) {
          return array.includes(options.hash.match)
        } else {
          throw "input is not array"
        }
        break;
    }
  } catch(error) {
    return false
  }
}
