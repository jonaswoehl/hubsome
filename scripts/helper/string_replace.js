module.exports = function(target, selector, replacement, options) {
  if ("hash" in options && "type" in options.hash) {
    switch (options.hash.type) {
      case "path":
        // if string is a path
        return target.replace("/" + selector, replacement)
        break;
    }
  } else {
    return target.replace(selector, replacement)
  }
}
