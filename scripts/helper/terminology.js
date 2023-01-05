export default function(options) {
    try {
        let terminology;
        if (options.data.root._locals) {
            terminology = options.data.root._locals.terminology;
        }
        if (typeof terminology == "object" && terminology[options.hash.type][options.hash.term]) {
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
                    case "article":
                        return "Artikel";
                    case "article_group":
                        return "Artikelgruppe";
                    case "business":
                        return "Unternehmen";
                    case "division":
                        return "Abteilung";
                    case "file":
                        return "Datei";
                    case "member":
                        return "Mitglied";
                    case "membership":
                        return "Mitgliedschaft";
                    case "page":
                        return "Seite";
                    case "role":
                        return "Rolle";
                    case "user":
                        return "Benutzer";
                    default:
                        return "error (undefined)";
                }
            }
        }
    } catch(error) {
        return error
    }
}