import connection from "../setup/connection.js";
import * as theme from "../../theme/index.js";

/** @type {import("@hubsome/types").GuestConfig} */
class Init {
	constructor() {
		this.custom = {}
	}
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} guestUuid 
 * @returns {Promise<import("@hubsome/types").GuestConfig | null>}
 */
function get(guestUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM guest WHERE uuid=?",
			values: [guestUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
				return
			}
			if (!results[0]?.config) {
				return resolve(null)
			}
			resolve(JSON.parse(results[0].config))
		})
	})
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} guestUuid 
 * @returns {Promise<import("@hubsome/types").GuestConfig["custom"] | null>}
 */
function getCustom(guestUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM guest WHERE uuid=?",
			values: [guestUuid]
		}, async function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				let result = null;
				if (results[0].config) {
					const config = JSON.parse(results[0].config);
					if (config?.custom) {
						result = config.custom
					}
				} else {
					const themeActive = await theme.active.get();
					const themeConfigInit = themeActive.config.setting?.guest?.config?.init ?? null;
					if (themeConfigInit) {
						await resetCustom(guestUuid)
					}
					result = themeConfigInit;
				}
				resolve(result)
			}
		})
	})
}

/**
 * 
 * @param {import("@hubsome/types").GuestConfig["custom"]} configCustom 
 * @param {import("@hubsome/types").ResourceUUID} guestUuid 
 * @returns {Promise<void>}
 */
function updateCustom(configCustom, guestUuid) {
	return new Promise(async function (resolve, reject) {
		let config = await get(guestUuid);
		if (!config) {
			config = new Init();
		}
		config.custom = configCustom;
		connection.query({
			sql: "UPDATE guest SET config=? WHERE uuid=?",
			values: [JSON.stringify(config), guestUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve()
			}
		})
	})
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} guestUuid 
 * @returns {Promise<void>}
 */
async function resetCustom(guestUuid) {
	const themeActive = await theme.active.get();
	const themeConfigInit = themeActive.config.setting?.guest?.config?.init ?? null;
	await updateCustom(themeConfigInit, guestUuid);
}

export { 
	Init, 
	get, 
	getCustom, 
	updateCustom, 
	resetCustom 
};