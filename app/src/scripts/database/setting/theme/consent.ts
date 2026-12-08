import type { ResourceUUID, SettingRaw, SettingThemeConsent } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";
import { bannerOption, isBanner, isPrivacyUrl, toText } from "@src/scripts/theme/consent-banner.js";

/** the longest heading and text of the banner the settings take */
export const titleLengthMax = 200;
export const descriptionLengthMax = 2000;

export class Init implements SettingThemeConsent {
    banner: SettingThemeConsent["banner"];
    title: SettingThemeConsent["title"];
    description: SettingThemeConsent["description"];
    privacy_url: SettingThemeConsent["privacy_url"];
    constructor() {
        this.banner = "theme";
        this.title = null;
        this.description = null;
        this.privacy_url = null;
    }
}

/**
 * the settings of the cookie banner - their defaults while the row is missing, e.g. before `database:sanitize` added it
 * to an instance from before this setting, and for a value it does not hold yet
 */
export async function get(): Promise<SettingThemeConsent> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["theme", "consent"]
    );
    const settingRow = result.rows.at(0);
    const init = new Init();
    if (!settingRow?.data || settingRow.type !== "consent") {
        return init;
    }
    const data = settingRow.data as Partial<SettingThemeConsent>;
    const privacyUrl = toText(data.privacy_url);
    return {
        banner: isBanner(data.banner) ? data.banner : init.banner,
        title: toText(data.title),
        description: toText(data.description),
        privacy_url: privacyUrl && isPrivacyUrl(privacyUrl) ? privacyUrl : init.privacy_url
    };
}

export async function update(
    data: SettingThemeConsent,
    userUuid?: ResourceUUID | null
): Promise<void> {
    if (!isBanner(data.banner)) {
        throw `the cookie banner is one of ${bannerOption.join(", ")}`;
    }
    const title = toText(data.title);
    const description = toText(data.description);
    const privacyUrl = toText(data.privacy_url);
    if (title && title.length > titleLengthMax) {
        throw `the heading of the cookie banner has at most ${titleLengthMax} characters`;
    }
    if (description && description.length > descriptionLengthMax) {
        throw `the text of the cookie banner has at most ${descriptionLengthMax} characters`;
    }
    if (privacyUrl && !isPrivacyUrl(privacyUrl)) {
        throw "the privacy policy is an address of the website (starting with /) or one with http or https";
    }
    const stored: SettingThemeConsent = {
        banner: data.banner,
        title,
        description,
        privacy_url: privacyUrl
    };
    userUuid = resolve(userUuid, "updated_by");
    const result = await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [stored, userUuid, "theme", "consent"]
    );
    // an instance from before this setting has no row yet
    if (result.rowCount === 0) {
        await connection.query(
            "INSERT INTO setting (kind, type, data, updated_by) VALUES ($1, $2, $3, $4)",
            ["theme", "consent", stored, userUuid]
        );
    }
}
