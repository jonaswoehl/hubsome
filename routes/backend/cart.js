// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", async function(req, res) {
    const cartAll = await database.cart.all.get();
    await Promise.all(cartAll.map(async function(cartItem) {
        await database.cart.shared.extend(cartItem.uuid, cartItem)
    }))
    res.render("site/cart/index", {
        title: [{
            name: "Warenkorb",
            link: "/backend/cart"
        }],
        cart: cartAll
    })
})

router.get("/:uuid/edit", async function(req, res) {
    const cartUuid = req.params.uuid;
    const cartData = await database.cart.data.get(cartUuid);
    res.render("site/cart/edit", {
        title: [{
            name: "Warenkorb",
            link: "/backend/cart"
        }, {
            name: "Bearbeiten",
            link: `/backend/cart/${cartUuid}/edit`
        }],
        cart: cartData
    })
})

export default router;
