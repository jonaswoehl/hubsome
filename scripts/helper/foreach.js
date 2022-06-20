// --------------------------------------------------
// to do
// --------------------------------------------------
import * as shared from "../shared/index.js";
import expressHandlebars from "express-handlebars";
const handlebars = expressHandlebars.create().handlebars;

export default function(context, options) {
  try {
    let result = "";
    if (context && context.length > 0) {
      let data;
      if (options.data) {
        data = handlebars.createFrame(options.data);
      }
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
          data.index = contextIndex;
          data.last = false;
          data.first = false;
          if (contextIndex == 0) {
            data.first = true;
          }
          if (contextIndex == context.length - 1) {
            data.last = true;
          }
          result += options.fn(context[contextIndex], {
            data: data
          })
        })
      }
    }
    return result
  } catch(error) {
    return options.fn(error)
  }
}
