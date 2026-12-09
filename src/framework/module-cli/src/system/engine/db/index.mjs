import { showHelp } from "../../parts/help.mjs";
import { assertName as assertNameLeaf } from "../../parts/naming.mjs";
import { generateSchema, listModels, runSeeder } from "./core.mjs";

let command = "",
	firstArg = "",
	secondArg = "";
let dbProgram = null;

function assertName(value, label) {
	try {
		return assertNameLeaf(value, label);
	} catch {
		console.error(`${label} is required.`);
		showHelp(dbProgram);
		process.exit(1);
	}
}

const handlers = {
	schema: () => generateSchema(),
	seed: async () => {
		const possibleModule = command?.startsWith("db:") ? firstArg : secondArg;
		const moduleName =
			possibleModule && !possibleModule.startsWith("--") ? possibleModule : "";
		await runSeeder(moduleName);
	},
	"module:seed": async () => {
		const moduleName = assertName(firstArg || secondArg, "Module name");
		await runSeeder(moduleName);
	},
	status: () => listModels(),
};

export function registerDbCommands(program, rawArgs) {
	dbProgram = program;
	command = rawArgs[0] || "";
	firstArg = rawArgs[1] || "";
	secondArg = rawArgs[2] || "";
	program
		.command("db [subcommand]")
		.description("Run database operations (schema, seed, status)")
		.allowUnknownOption(true)
		.action(async (subcommand) => {
			const handler = handlers[subcommand];
			if (handler) return await handler();
			console.error(`Unknown db command: ${subcommand || ""}`);
			showHelp(dbProgram);
			process.exit(1);
		});

	const cmd = (name, desc, opts = []) => {
		const c = program
			.command(`db:${name}`)
			.description(desc)
			.allowUnknownOption(true);
		for (const o of opts) c.option(o.flag, o.description);
		c.action(handlers[name]);
	};

	cmd("schema", "Regenerate src/database/schema/index.ts from module models");
	cmd("seed", "Run all seeders or one module seeder set");
	cmd("module:seed", "Run seeders for a specific module");
	cmd("status", "Show discovered model files");
}
