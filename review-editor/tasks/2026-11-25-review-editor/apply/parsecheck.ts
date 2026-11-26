import { readFile } from "node:fs/promises";
import { parseNarration } from "/Users/martin/Develop/slidev/stem/main/watches/addons/narration/narration.ts";
const shape = async (path: string) => {
  const text = await readFile(path, "utf8");
  return [...text.matchAll(/<!--\s*narration\s*\n([\s\S]*?)-->/g)].map((match) =>
    parseNarration(match[1] ?? "").map((part) => part.blocks.map((block) => block.kind).join(",")).join(" | "));
};
const [before, after] = await Promise.all([shape(process.argv[2]!), shape(process.argv[3]!)]);
let differ = 0;
before.forEach((value, index) => { if (value !== after[index]) { differ += 1; console.log("narration", index + 1, "\n  before:", value, "\n  after: ", after[index]); } });
console.log(before.length, "narrations;", differ, "differ in their parts and blocks");
