module.exports = function(target, selector, replacement, type) {
  switch (type) {
    case "path":
      // if string is a path
      return target.replace("/" + selector, replacement)
      break;
  }

}
