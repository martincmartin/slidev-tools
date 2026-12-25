#!/usr/bin/env node
// The command `slidev-handout` (../src/cli.ts). JavaScript, and it loads the
// tool with jiti, because Node does not run TypeScript that is in
// node_modules, where a talk has this package. Slidev loads an addon's setup
// files with jiti too.
import { createJiti } from "jiti";

const { main } = await createJiti(import.meta.url).import("../src/cli.ts");
process.exitCode = await main(process.argv.slice(2));
