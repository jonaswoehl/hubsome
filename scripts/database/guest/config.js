// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as theme from "../../theme/index.js";

class Init {
	constructor() {
		this.custom = {}
	}
}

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
				resolve(null)
				return
			}
			resolve(JSON.parse(results[0].config))
		})
	})
}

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

async function resetCustom(guestUuid) {
	const themeActive = await theme.active.get();
	const themeConfigInit = themeActive.config.setting?.guest?.config?.init ?? null;
	await updateCustom(themeConfigInit, guestUuid);
	return
}

export { 
	Init, 
	get, 
	getCustom, 
	updateCustom, 
	resetCustom 
};