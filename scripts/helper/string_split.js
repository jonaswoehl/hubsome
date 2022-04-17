module.exports = function(target, selector, type) {
  switch (type) {
    case "path":
      // if string is a path
      let splitArray = target.split(selector);
      splitArray.pop();
      return splitArray;
      break;
  }

}
