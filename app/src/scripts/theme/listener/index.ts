import set from "./set.js";
import cartAddArticle from "./cart/add-article.js";
import cartRemoveArticle from "./cart/remove-article.js";
import signinRequest from "./signin/request.js";
import signinRequestPrivateAccess from "./signin/request-private-access.js";
import signinTwoFactor from "./signin/two-factor.js";

export default {
    set: set,
    "cart/add-article": cartAddArticle,
    "cart/remove-article": cartRemoveArticle,
    "signin/request": signinRequest,
    "signin/request-private-access": signinRequestPrivateAccess,
    "signin/two-factor": signinTwoFactor
};
