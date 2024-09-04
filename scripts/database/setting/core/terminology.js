import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.resource = {
            advisor: "Mitarbeiter",
            api: "Schnittstelle",
            article: "Artikel",
            backup: "Sicherung",
            business: "Unternehmen",
            cart: "Warenkorb",
            cookie: "Cookie",
            component: "Modul",
            country: "Land",
            currency: "Währung",
            division: "Abteilung",
            email: "E-Mail",
            event: "Ereignis",
            extension: "Erweiterung",
            field: "Feld",
            file: "Datei",
            gender: "Geschlecht",
            global: "Variable",
            guest: "Gastnutzer",
            event: "Verlauf",
            locale: "Übersetzung",
            mailbox: "Postfach",
            member: "Ansprechpartner",
            membership: "Mitgliedschaft",
            message: "Nachricht",
            navigation: "Navigation",
            order: "Bestellung",
            page: "Seite",
            policy: "Zugriffsregel",
            post: "Beitrag",
            promotion: "Verkaufsaktion",
            resource: "Ressource",
            role: "Backend-Berechtigung",
            script: "Skript",
            session: "Sitzung",
            share: "Freigabe",
            survey: "Umfrage",
            tag: "Tag",
            theme: "Theme",
            token: "Token",
            unit: "Einheit",
            user: "Backend-Nutzer",
            voucher: "Gutschein-Code"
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
