/**
 * Token-to-CSS converter for SellSnap.
 *
 * Reads:
 *   tokens/color-tokens.json   → extracts only "color.role" (light & dark)
 *   tokens/design-tokens.tokens.json → extracts typography styles
 *
 * Writes:
 *   tokens/tokens.css
 *
 * Run:  node tokens/generate-tokens.js
 */

const fs = require('fs');
const path = require('path');

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

/**
 * Converts camelCase to kebab-case.
 *   "onPrimaryContainer" → "on-primary-container"
 */
function camelToKebab(str) {
  return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

/**
 * Resolves token references like "{color.palette.primary.100}"
 * against the full color data object.
 */
function resolveReference(ref, colorData) {
  // Strip leading { and trailing }
  const path = ref.replace(/^\{/, '').replace(/\}$/, '');
  const parts = path.split('.');

  let current = colorData;
  for (const part of parts) {
    if (current === undefined || current === null) return ref;
    current = current[part];
  }

  return typeof current === 'string' ? current : ref;
}

/**
 * Adds a unit suffix to a numeric value based on the CSS property.
 */
function addUnit(property, value) {
  if (typeof value !== 'number') return value;
  if (value === 0) return '0';

  switch (property) {
    case 'fontSize':
    case 'lineHeight':
      return `${value}px`;
    case 'letterSpacing':
      return `${value}em`;
    case 'fontWeight':
      return `${value}`;
    default:
      return `${value}px`;
  }
}

/* ------------------------------------------------------------------ */
/*  Color Tokens  (role only — no primitives)                         */
/* ------------------------------------------------------------------ */

function processColorTokens(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const roles = raw.color.role; // { light: {…}, dark: {…} }
  const lines = [];

  // Light theme — lives on :root
  lines.push('  /* ─── Light Theme Color Roles ─── */');
  for (const [token, ref] of Object.entries(roles.light)) {
    const resolved = resolveReference(ref, raw);
    lines.push(`  --color-${camelToKebab(token)}: ${resolved};`);
  }

  // Dark theme — lives on [data-theme="dark"]
  const darkLines = [];
  darkLines.push('  /* ─── Dark Theme Color Roles ─── */');
  for (const [token, ref] of Object.entries(roles.dark)) {
    const resolved = resolveReference(ref, raw);
    darkLines.push(`  --color-${camelToKebab(token)}: ${resolved};`);
  }

  return { lightLines: lines, darkLines };
}

/* ------------------------------------------------------------------ */
/*  Typography Tokens                                                 */
/* ------------------------------------------------------------------ */

/**
 * CSS property mapping from token keys to actual CSS property names.
 */
const CSS_PROP_MAP = {
  fontSize: 'font-size',
  fontFamily: 'font-family',
  fontWeight: 'font-weight',
  fontStyle: 'font-style',
  lineHeight: 'line-height',
  letterSpacing: 'letter-spacing',
  textDecoration: 'text-decoration',
  textCase: 'text-transform',
};

/** Properties worth turning into variables (skip noise like paragraphIndent). */
const USEFUL_PROPS = [
  'fontSize',
  'fontFamily',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
];

function processTypographyTokens(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const styles = raw.font['baseline type style tokens'];
  const lines = [];

  lines.push('  /* ─── Typography Tokens ─── */');

  // Categories: display, headline, title, body, label
  for (const [category, sizes] of Object.entries(styles)) {
    lines.push('');
    lines.push(`  /* ${category} */`);

    // Sizes: large, medium, small
    for (const [size, data] of Object.entries(sizes)) {
      const values = data.value; // the actual numeric/string values
      const prefix = `--typo-${category}-${size}`;

      for (const prop of USEFUL_PROPS) {
        const cssName = CSS_PROP_MAP[prop];
        let value = values[prop];

        // Wrap font family in quotes
        if (prop === 'fontFamily') {
          value = `'${value}', sans-serif`;
        } else {
          value = addUnit(prop, value);
        }

        lines.push(`  ${prefix}-${cssName}: ${value};`);
      }
    }
  }

  return lines;
}

/* ------------------------------------------------------------------ */
/*  Assemble & Write                                                  */
/* ------------------------------------------------------------------ */

const tokensDir = __dirname;
const colorFile = path.join(tokensDir, 'color-tokens.json');
const typoFile = path.join(tokensDir, 'design-tokens.tokens.json');
const outFile = path.join(tokensDir, 'tokens.css');

const { lightLines, darkLines } = processColorTokens(colorFile);
const typoLines = processTypographyTokens(typoFile);

const css = `/* ================================================================
 *  SellSnap Design Tokens
 *  AUTO-GENERATED — do not edit by hand.
 *  Source:  color-tokens.json  ·  design-tokens.tokens.json
 *  Script:  tokens/generate-tokens.js
 * ================================================================ */

:root {
${lightLines.join('\n')}

${typoLines.join('\n')}
}

/* Dark theme override */
[data-theme="dark"] {
${darkLines.join('\n')}
}
`;

fs.writeFileSync(outFile, css, 'utf-8');
console.log(`✅  Tokens written to ${path.relative(process.cwd(), outFile)}`);
console.log(`    • ${lightLines.length - 1} light-mode color roles`);
console.log(`    • ${darkLines.length - 1} dark-mode color roles`);
console.log(`    • ${typoLines.filter((l) => l.includes('--typo')).length} typography variables`);
