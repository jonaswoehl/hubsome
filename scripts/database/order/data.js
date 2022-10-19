// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as cart from "../cart/index.js";
import * as shared from "../../shared/index.js";
const database = {
    cart: cart
}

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

function createFromCart(cartUuid) {
    return new Promise(async function(resolve, reject) {
        try {
            const cartData = await database.cart.data.get(cartUuid);
            const uuid = shared.uuid.create();
            connection.query({
                sql: "INSERT INTO order (uuid, created_by)",
                values: [uuid, cartData.resource_uuid]
            }, async function(error, results, fields) {
                if (error) {
                    throw error
                } else {
                    await database.cart.data.remove(cartUuid);
                    resolve();             
                }
            })
        } catch(error) {
            reject(error)
        }
    })
}

export {get, createFromCart}