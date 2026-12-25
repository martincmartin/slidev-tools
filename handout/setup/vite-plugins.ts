// Prints the live page's URL when the dev server starts, after Slidev's own
// list, in every talk that has this addon. Not in an export, which starts a
// server too.
import { styleText } from "node:util";
import type { VitePluginsSetup } from "@slidev/types";

/** The width of the labels in Slidev's list, up to its `>`. */
const LABEL_WIDTH = 22;

const setup: VitePluginsSetup = ({ mode }) =>
  mode === "dev"
    ? {
        name: "handout:print-url",
        configureServer({ httpServer, config }) {
          httpServer?.once("listening", () => {
            const address = httpServer.address();
            if (address === null || typeof address === "string") return;
            const portAndBase = `${String(address.port)}${config.base.replace(/\/$/, "")}`;
            const url = `http://localhost:${styleText("bold", portAndBase)}/handout`;
            const label = "  handout".padEnd(LABEL_WIDTH);
            // Slidev has no hook to add a line. It prints its list in one
            // step, right after the server starts to listen, and a timer
            // runs after that step.
            setTimeout(() => {
              console.log(
                `${styleText("dim", label)}> ${styleText("blue", url)}\n`,
              );
            });
          });
        },
      }
    : [];

export default setup;
