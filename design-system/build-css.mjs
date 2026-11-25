// Generates design-system/dist/tokens.css (CSS custom properties) and
// design-system/dist/tokens.flat.json from the canonical design system file.
// Usage: node design-system/build-css.mjs
// Never edit the generated files by hand. Edit intellitask.design-system.json and re-run.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(readFileSync(join(here, "intellitask.design-system.json"), "utf8"));

const PREFIX = "it";
// Spec-only sections: documented in JSON, not emitted as CSS variables.
const SKIP = new Set(["meta", "components", "principles", "governance", "responsive", "rules"]);

const kebab = (s) => String(s).replace(/_/g, "-").replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const varName = (path) => `--${PREFIX}-${path.map(kebab).join("-")}`;

// {semantic.bg.canvas} -> var(--it-semantic-bg-canvas)
const resolveAliases = (value) =>
  typeof value === "string"
    ? value.replace(/\{([^}]+)\}/g, (_, ref) => {
        const parts = ref.split(".");
        let node = source;
        for (const p of parts) {
          node = node?.[p];
          if (node === undefined) throw new Error(`Unresolved token reference {${ref}}`);
        }
        return `var(${varName(parts)})`;
      })
    : value;

const format = (value, type) => {
  if (type === "fontFamily" && Array.isArray(value))
    return value.map((f) => (/\s/.test(f) && !f.startsWith("{") ? `"${f}"` : f)).join(", ");
  if (type === "cubicBezier" && Array.isArray(value)) return `cubic-bezier(${value.join(", ")})`;
  return resolveAliases(String(value));
};

const lines = [];
const flat = {};

const emit = (path, value) => {
  lines.push(`  ${varName(path)}: ${value};`);
  flat[path.join(".")] = value;
};

const walk = (node, path, inheritedType) => {
  if (!node || typeof node !== "object") return;
  const type = node.$type ?? inheritedType;
  if ("$value" in node) {
    if (type === "typography") {
      const v = node.$value;
      const size = v.fontSize, lh = v.lineHeight, weight = v.fontWeight;
      const family = resolveAliases(v.fontFamily);
      emit([...path, "size"], size);
      emit([...path, "line-height"], String(lh));
      emit([...path, "weight"], String(weight));
      emit([...path, "tracking"], v.letterSpacing);
      emit([...path, "family"], family);
      emit(path, `${weight} var(${varName([...path, "size"])})/${lh} ${family}`);
    } else {
      emit(path, format(node.$value, type));
    }
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$") || SKIP.has(key)) continue;
    walk(child, [...path, key], type);
  }
};

for (const [key, group] of Object.entries(source)) {
  if (key.startsWith("$") || SKIP.has(key)) continue;
  walk(group, [key], undefined);
}

// Responsive type overrides (typography.rules.responsive)
const below768 = source.typography.rules.responsive.below768;
const responsive = Object.entries(below768)
  .map(([style, size]) => `    ${varName(["typography", "style", style, "size"])}: ${size};`)
  .join("\n");

const css = `/* GENERATED FILE: do not edit.
 * Source: design-system/intellitask.design-system.json (v${source.meta.version})
 * Regenerate: node design-system/build-css.mjs
 */
:root {
${lines.join("\n")}
}

@media (max-width: ${source.breakpoints.md.$value}) {
  :root {
${responsive}
  }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    ${varName(["motion", "duration", "base"])}: ${source.motion.duration.fast.$value};
    ${varName(["motion", "duration", "slow"])}: ${source.motion.duration.fast.$value};
    ${varName(["motion", "duration", "cinematic"])}: ${source.motion.duration.fast.$value};
  }
}
`;

mkdirSync(join(here, "dist"), { recursive: true });
writeFileSync(join(here, "dist", "tokens.css"), css);
writeFileSync(join(here, "dist", "tokens.flat.json"), JSON.stringify(flat, null, 2) + "\n");
console.log(`Wrote ${lines.length} CSS variables to design-system/dist/tokens.css`);
