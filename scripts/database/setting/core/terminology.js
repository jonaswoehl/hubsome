import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.resource = {
            advisor: "Mitarbeiter",
            article: "Artikel",
            business: "Unternehmen",
            cookie: "Cookie",
            component: "Modul",
            email: "E-Mail",
            file: "Datei",
            event: "Verlauf",
            mailbox: "Postfach",
            member: "Ansprechpartner",
            membership: "Mitgliedschaft",
            navigation: "Navigation",
            page: "Seite",
            policy: "Zugriffsregel",
            post: "Beitrag",
            role: "Backend-Berechtigung",
            share: "Freigabe",
            survey: "Umfrage",
            tag: "Tag",
            theme: "Theme",
            token: "Token",
            user: "Backend-Nutzer"
        };
        this.action = {
            add: "Hinzufügen",
            delete: "Löschen"
        }
    }
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "terminology"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                let terminology = JSON.parse(results[0].data);
                resolve(terminology);
            }
        })
    })
}

function updateResource(resourceData) {
    return new Promise(async function (resolve, reject) {
        try {
            let terminologyData = await get();
            terminologyData.resource = resourceData;
            await update(terminologyData);
            resolve()
        } catch (error) {
            reject(error)
        }
    })
}

function update(data) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
            values: [JSON.stringify(data), "core", "terminology"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export { Init, get, updateResource };
