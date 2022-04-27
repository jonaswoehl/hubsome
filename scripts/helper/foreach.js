// --------------------------------------------------
// to do
// --------------------------------------------------
const shared = require("../shared");
const handlebars = require("express-handlebars").create().handlebars;

module.exports = function(context, options) {
  try {
    // shared.debug("foreach options", options)
    // shared.debug("foreach context", context)
    let result = "";
    if (context && context.length > 0) {
      if ("hash" in options && "id" in options.hash) {
        let navigationIndex = context.findIndex(function(item) {
          return item.code == options.hash.id
        });
        if (context[navigationIndex].section.length > 0) {
          context[navigationIndex].section.forEach(function(sectionItem) {
            result += options.fn(sectionItem)
          })
        }
      } else {
        context.forEach(function(contextItem, contextIndex) {
          result += options.fn(context[contextIndex])
        })
      }
    }
    return result
  } catch(error) {
    return options.fn(error)
  }
}
