import { readFile } from "node:fs/promises";
import { parseReply } from "./code/suggestions.ts";
import { locate } from "./code/match.ts";
const [articlePath, ...replies] = process.argv.slice(2) as [string, ...string[]];
const article = await readFile(articlePath, "utf8");
const lines = article.split("\n");
const part2 = lines.findIndex((l) => /PART 2/.test(l));
const part1 = lines.slice(0, part2).join("\n");
const prose = part1.split(/\n\s*\n/).map((p) => p.replace(/^> ?/gm, "").trim()).filter((p) => p && !p.startsWith("#") && !p.startsWith("[Figure") && !p.startsWith("|") && !p.startsWith("_"));
const sentences = prose.flatMap((p) => p.split(/(?<=[.!?])\s+/)).filter((s) => s.length >= 20);
console.log("Part 1 ends at line", part2 + 1, "; words", part1.split(/\s+/).length, "; sentences", sentences.length);
for (const path of replies) {
  const { suggestions } = parseReply(await readFile(path, "utf8"));
  const places = suggestions.map((s) => { const l = locate(article, [{ start: 0, end: article.length }], s.find); return l.kind === "once" ? article.slice(0, l.span.start).split("\n").length : -1; });
  console.log(path.split("/").pop(), "lines:", places.join(" "));
}
