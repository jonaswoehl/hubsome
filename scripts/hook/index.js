import apiRouteAdvisorGet from "./api/route/advisor/get.js";
import apiRouteAdvisorList from "./api/route/advisor/list.js";
import apiRouteArticleGet from "./api/route/article/get.js";
import apiRouteArticleList from "./api/route/article/list.js";
import articleCreate from "./article/create.js";
import articleUpdate from "./article/update.js";
import cartAddArticle from "./cart/add_article.js";
import cartCreate from "./cart/create.js";
import cartGetByOwner from "./cart/get_by_owner.js";
import fileFileCreateDirectory from "./file/file/create_directory.js";
import fileFileCreateFile from "./file/file/create_file.js";
import orderCancel from "./order/cancel.js";
import orderCreate from "./order/create.js";
import orderCreateFromCart from "./order/create_from_cart.js";
import orderCreateFromSessionCart from "./order/create_from_session_cart.js";
import pageCreate from "./page/create.js";
import pageDelete from "./page/delete.js";
import pageUpdate from "./page/update.js";
import postCreate from "./post/create.js";
import postDelete from "./post/delete.js";
import postUpdate from "./post/update.js";
import renderSite from "./render/site.js";
import searchBackend from "./search/backend.js";
import searchFrontend from "./search/frontend.js";
import sessionSigninRequest from "./session/signin/request.js";
import sessionSigninVerify from "./session/signin/verify.js";

export default {
    "api/route/advisor/get": apiRouteAdvisorGet,
    "api/route/advisor/list": apiRouteAdvisorList,
    "api/route/article/get": apiRouteArticleGet,
    "api/route/article/list": apiRouteArticleList,
    "article/create": articleCreate,
    "article/update": articleUpdate,
    "cart/add_article": cartAddArticle,
    "cart/checkout": orderCreateFromCart,
    "cart/create": cartCreate,
    "cart/get_by_owner": cartGetByOwner,
    "file/file/createDirectory": fileFileCreateDirectory,
    "file/file/createFile": fileFileCreateFile,
    "order/cancel": orderCancel,
    "order/create": orderCreate,
    "order/create_from_cart": orderCreateFromCart,
    "order/create_from_session_cart": orderCreateFromSessionCart,
    "page/create": pageCreate,
    "page/delete": pageDelete,
    "page/update": pageUpdate,
    "post/create": postCreate,
    "post/update": postUpdate,
    "post/delete": postDelete,
    "render/site": renderSite,
    "search/backend": searchBackend,
    "search/frontend": searchFrontend,
    "session/signin/request": sessionSigninRequest,
    "session/signin/verify": sessionSigninVerify
}