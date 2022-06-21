// --------------------------------------------------
// creates an html element with an avatar of a given user name
// usage:
//  {{{avatar [first string] [second string]}}}
// --------------------------------------------------
export default function(options) {
  if (typeof options == "object") {
    switch (options.hash.type) {
      case "brand":
        switch (options.hash.property) {
          case "signin-background":
            return "/media/core/signin/background_" + options.hash.size.toLowerCase() + ".png"
            break;
        }
        break;
    }
  }
}
