// Regenerates the design tokens from the canonical design system and copies them into the app.
// The canonical source is ../design-system/intellitask.design-system.json. Never edit src/styles/tokens.css by hand.
// When the design-system folder isn't available (e.g. a deploy that only uploads web/), the committed
// src/styles/tokens.css is used as-is.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const generator = join(root, "design-system", "build-css.mjs");
const target = join(here, "..", "src", "styles", "tokens.css");

if (!existsSync(generator)) {
  if (!existsSync(target)) throw new Error("No design-system folder and no committed tokens.css. Can't build styles.");
  console.log("design-system/ not found; using the committed web/src/styles/tokens.css");
} else {
  execFileSync(process.execPath, [generator], { stdio: "inherit" });
  copyFileSync(join(root, "design-system", "dist", "tokens.css"), target);
  console.log("Synced tokens into web/src/styles/tokens.css");
}
