import type { SettingCoreTerminology, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreTerminology {
    resource: SettingCoreTerminology["resource"];
    action: SettingCoreTerminology["action"];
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
            locale: "Übersetzung",
            mailbox: "Postfach",
            member: "Mitglied",
            membership: "Mitgliedschaft",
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
            tax_rate: "Steuersatz",
            theme: "Theme",
            token: "Token",
            unit: "Einheit",
            user: "Backend-Nutzer",
            voucher: "Gutschein-Code"
        };
        this.action = {
            add: "Hinzufügen",
            delete: "Löschen"
        };
    }
}

export async function get(): Promise<SettingCoreTerminology> {
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "terminology"]
    );
    const settingRow = rows.at(0);
    if (!settingRow?.data || settingRow.type !== "terminology") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function updateResource(
    resourceData: SettingCoreTerminology["resource"]
): Promise<void> {
    const terminologyData = await get();
    terminologyData.resource = resourceData;
    await update(terminologyData);
}

async function update(data: SettingCoreTerminology): Promise<void> {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(data), "core", "terminology"]
    );
}
