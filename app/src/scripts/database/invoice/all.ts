import type { InvoiceRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { columnWithoutPdf } from "./data.js";

/** 
 * every invoice, without the documents 
 */
export async function get(): Promise<InvoiceRaw[] | null> {
    const result = await connection.query<InvoiceRaw>(`SELECT ${columnWithoutPdf} FROM invoice ORDER BY id`);
    return result.rows.length > 0 ? result.rows : null;
}
