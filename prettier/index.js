// The plugin (src/plugin.ts), as Prettier loads it. JavaScript, and it loads
// the plugin with jiti, because Node does not run TypeScript that is in
// node_modules, where a talk has this package.
import { createJiti } from "jiti";

export const { options, parsers, printers } = await createJiti(
  import.meta.url,
).import("./src/plugin.ts");
