// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as cart from "../cart/index.js";
import * as cartHasResource from "../cart_has_resource/index.js";
import * as orderHasResource from "../order_has_resource/index.js";
import * as shared from "../../shared/index.js";
const database = {
    cart: cart,
    cartHasResource: cartHasResource,
    orderHasResource: orderHasResource
}

const status = [
    {
        code: "pending"
    }, 
    {
        code: "cancelled"
    },
    {
        code: "confirmed"
    },
    {
        code: "processing"
    },
    {
        code: "shipped"
    },
    {
        code: "delivered"
    }, 
    {
        code: "closed"
    }
]

function get(orderUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM order WHERE uuid=?",
            values: [orderUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function createFromCart(cartUuid, orderUuid) {
    return new Promise(async function(resolve, reject) {
        try {
            const cartData = await database.cart.data.get(cartUuid);
            await database.cart.shared.extendResource(cartData);
            const uuid = orderUuid !== undefined ? orderUuid : shared.uuid.create();
            if (cartData.article === null) {
                throw `no articles in cart ${cartData.uuid}`
            }
            connection.query({
                sql: "INSERT INTO `order` (uuid, reference_number, resource_uuid, resource, status, created_by) VALUES (?, ?, ?, ?, ?, ?)",
                values: [uuid, "123", cartData.resource_uuid, cartData.resource, "pending", cartData.resource]
            }, async function(error, results, fields) {
                if (error) {
                    throw error
                } else {
                    const articleDataProperty = ["reference_number", "name", "price_cost", "price_sales"]
                    for (const articleItem of cartData.article) {
                        await database.orderHasResource.article.create(uuid, articleItem.uuid, articleItem)
                    }
                    await database.cart.data.remove(cartUuid);
                    await database.cartHasResource.article.clear(cartUuid);
                    resolve();             
                }
            })
        } catch(error) {
            reject(error)
        }
    })
}

export {get, createFromCart}