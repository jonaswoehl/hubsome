import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

const statusValid = [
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
];

const sourceValid = ["core", "api"];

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

function create(orderData) {
    return new Promise(async function(resolve, reject) {
        try {
            const {
                uuid = shared.uuid.create(),
                reference_number = shared.uuid.create(),
                resource,
                resource_uuid,
                status = "pending",
                source = "core"
            } = orderData;
            if (!sourceValid?.includes(source)) {
                throw "source is not valid"
            }
            connection.query({
                sql: "INSERT INTO `order` (uuid, reference_number, resource_uuid, resource, status, source, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
                values: [uuid, reference_number, resource_uuid, resource, status, source, resource]
            }, function(error, results, fields) {
                if (error) {
                    throw error
                }
                resolve(uuid)
            })
        } catch(error) {
            reject(error)
        }
    })
}

export { 
    get, 
    create
}