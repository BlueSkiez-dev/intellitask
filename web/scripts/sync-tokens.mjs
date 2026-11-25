// Regenerates the design tokens from the canonical design system and copies them into the app.
// The canonical source is ../design-system/intellitask.design-system.json. Never edit src/styles/tokens.css by hand.
import { execFileSync } from "node:child_process";
import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
execFileSync(process.execPath, [join(root, "design-system", "build-css.mjs")], { stdio: "inherit" });
copyFileSync(join(root, "design-system", "dist", "tokens.css"), join(here, "..", "src", "styles", "tokens.css"));
console.log("Synced tokens into web/src/styles/tokens.css");
