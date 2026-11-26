import { readFile } from "node:fs/promises";
import { locate, narrationSpans } from "./match.ts";
const [articlePath, slidesPath] = process.argv.slice(2) as [string, string];
const article = await readFile(articlePath, "utf8");
const slides = await readFile(slidesPath, "utf8");
const spans = narrationSpans(slides);
const counts: Record<string, number> = {};
const missing: string[] = [];
for (const paragraph of article.split(/\n\s*\n/)) {
  const body = paragraph.replace(/^> ?/gm, "").trim().replace(/^\*\*[^*]+\*\*\s*/, "");
  if (body === "" || body.startsWith("#") || body.startsWith("[Figure") || body.startsWith("|")) continue;
  for (const sentence of body.split(/(?<=[.!?])\s+/)) {
    if (sentence.length < 20) continue;
    const kind = locate(slides, spans, sentence).kind;
    counts[kind] = (counts[kind] ?? 0) + 1;
    if (kind === "missing") missing.push(sentence.replace(/\s+/g, " ").slice(0, 100));
  }
}
console.log(counts);
console.log(missing.join("\n"));
