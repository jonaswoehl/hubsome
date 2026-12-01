import database from "@src/scripts/database/index.js";
import theme from "@src/scripts/theme/index.js";

/** what the theme settings show besides the cache: the active theme with its views and layouts */
export async function getThemeSettingView() {
    const themeActiveData = await database.theme.data.getActive();
    if (!themeActiveData) {
        throw "can not find active theme";
    }
    themeActiveData.view = await theme.active.getView();
    themeActiveData.layout = await theme.active.getLayout();
    return { theme_active: themeActiveData };
}
