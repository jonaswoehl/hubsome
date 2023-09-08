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

function get(advisorUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM advisor WHERE uuid=?",
			values: [advisorUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
				return
			}
			console.log(results)
			if (!results[0]?.config) {
				resolve(null)
				return
			}
			resolve(JSON.parse(results[0].config))
		})
	})
}

function getCustom(advisorUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM advisor WHERE uuid=?",
			values: [advisorUuid]
		}, async function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				let result = null;
				if (results[0].config) {
					const config = JSON.parse(results[0].config);
					if (config.custom) {
						result = config.custom
					}
				} else {
					const themeActive = await theme.active.get();
					const themeConfigInit = themeActive.config.setting?.advisor?.config?.init ?? null;
					if (themeConfigInit) {
						await resetCustom(advisorUuid)
					}
					result = themeConfigInit;
				}
				resolve(result)
			}
		})
	})
}

function updateCustom(configCustom, advisorUuid) {
	return new Promise(async function (resolve, reject) {
		let config = await get(advisorUuid);
		if (!config) {
			config = new Init();
		}
		config.custom = configCustom;
		connection.query({
			sql: "UPDATE advisor SET config=? WHERE uuid=?",
			values: [JSON.stringify(config), advisorUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve()
			}
		})
	})
}

async function resetCustom(advisorUuid) {
	const themeActive = await theme.active.get();
	const themeConfigInit = themeActive.config.setting?.advisor?.config?.init ?? null;
	await updateCustom(themeConfigInit, advisorUuid);
	return
}

export { 
	Init, 
	get, 
	getCustom, 
	updateCustom, 
	resetCustom 
};