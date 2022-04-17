const shared = require("../shared");

module.exports = function(options) {
  let terminology;
  if (options.data.root._locals) {
    terminology = options.data.root._locals.terminology;
  }
  shared.debug("terminology helper", terminology)
  if (terminology !== null && terminology[options.hash.type][options.hash.term]) {
    return terminology[options.hash.type][options.hash.term]
  } else {
    if (options.hash.fallback) {
      // if fallback was provided inside the helper call
      return options.hash.fallback
    } else {
      // if no fallback was provided inside the helper call
      switch (options.hash.term) {
        case "advisor":
          return "Berater";
          break;
        case "business":
          return "Unternehmen";
          break;
        case "division":
          return "Abteilung";
          break;
        case "member":
          return "Mitglied";
          break;
        case "membership":
          return "Mitgliedschaft";
          break;
        case "role":
          return "Rolle";
          break;
        case "user":
          return "Benutzer";
          break;
        default:
          return "error (undefined)";
          break;
      }
    }
  }
}
