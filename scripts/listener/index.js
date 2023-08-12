import articleCreate from "./article/create.js";
import articleDelete from "./article/delete.js";
import articleUpdate from "./article/update.js";
import businessCreate from "./business/create.js";
import businessDelete from "./business/delete.js";
import businessUpdate from "./business/update.js";
import fileNavigateBrowser from "./file/navigate-browser.js";
import pageCreate from "./page/create.js";
import pageDelete from "./page/delete.js";
import pageUpdate from "./page/update.js";
import sharedSearch from "./shared/search.js";

export default {
    "article/create": articleCreate,
    "article/delete": articleDelete,
    "article/update": articleUpdate,
    "business/create": businessCreate,
    "business/delete": businessDelete,
    "business/update": businessUpdate,
    "file/navigate-browser": fileNavigateBrowser,
    "page/create": pageCreate,
    "page/delete": pageDelete,
    "page/update": pageUpdate,
    "shared/search": sharedSearch
}