import type { Theme, ThemeRaw } from "@types";

import database from "@src/scripts/database/index.js";

export async function extend(themeData: ThemeRaw): Promise<Theme> {
    themeData.file =
        themeData.file_uuid !== null
            ? await database.file.data.get(themeData.file_uuid)
            : null;
    themeData._resource = "theme";
    return themeData as Theme;
}
