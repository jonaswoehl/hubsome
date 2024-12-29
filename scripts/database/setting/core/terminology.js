import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.resource = {
            api: "Schnittstelle",
            article: "Artikel",
            backup: "Sicherung",
            business: "Unternehmen",
            cart: "Warenkorb",
            cookie: "Cookie",
            component: "Modul",
            country: "Land",
            currency: "Währung",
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
            tag: "Tag",
            theme: "Theme",
            token: "Token",
            unit: "Einheit",
            user: "Backend-Nutzer",
            voucher: "Gutschein-Code",
        };
        this.action = {
            add: "Hinzufügen",
            delete: "Löschen",
        };
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreTerminology>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM setting WHERE kind=? AND type=?",
                values: ["core", "terminology"],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    let terminology = JSON.parse(results[0].data);
                    resolve(terminology);
                }
            }
        );
    });
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreTerminology["resource"]} resourceData
 * @returns {Promise<void>}
 */
async function updateResource(resourceData) {
    const terminologyData = await get();
    terminologyData.resource = resourceData;
    await update(terminologyData);
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreTerminology} data
 * @returns {Promise<void>}
 */
function update(data) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
                values: [JSON.stringify(data), "core", "terminology"],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

export { Init, get, updateResource };
