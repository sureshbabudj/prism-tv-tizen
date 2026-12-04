/**
 * PostCSS plugin to rewrite modern CSS syntax emitted by Tailwind v3.4 into
 * forms supported by older Samsung Tizen TV browsers (Chrome 56–76 / WebKit):
 *
 * 1. Strips `:where(...)` from Tailwind Preflight selectors (`:where()` arrived
 *    in Chrome 88; Chrome < 88 drops the entire comma-separated rule, which
 *    caused `<button>` resets to be ignored and buttons to turn opaque white).
 * 2. Rewrites CSS Color 4 space-separated `rgb(R G B / A)` and `hsl(H S L / A)`
 *    into comma-separated `rgba(R, G, B, A)` / `hsla(H, S, L, A)` (Chrome < 65
 *    drops space-separated slash syntax).
 * 3. Expands 4-digit `#RGBA` and 8-digit `#RRGGBBAA` hex colors into
 *    `rgba(R, G, B, A)` (Chrome < 62 compatibility).
 * 4. Adds `grid-gap` fallback before `gap` declarations (Chrome 57–65 CSS Grid
 *    requires `grid-gap`).
 */

function expandHexAlpha(hex) {
  const raw = hex.slice(1);
  if (raw.length === 4) {
    const r = parseInt(raw[0] + raw[0], 16);
    const g = parseInt(raw[1] + raw[1], 16);
    const b = parseInt(raw[2] + raw[2], 16);
    const a = Number((parseInt(raw[3] + raw[3], 16) / 255).toFixed(3));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  if (raw.length === 8) {
    const r = parseInt(raw.slice(0, 2), 16);
    const g = parseInt(raw.slice(2, 4), 16);
    const b = parseInt(raw.slice(4, 6), 16);
    const a = Number((parseInt(raw.slice(6, 8), 16) / 255).toFixed(3));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return hex;
}

/**
 * Replaces `rgb(r g b / a)` and `hsl(h s l / a)` (including nested `var(...)`
 * inside the alpha channel) with `rgba(r, g, b, a)` / `hsla(h, s, l, a)`.
 */
export function rewriteSpaceColorSyntax(value) {
  let result = '';
  let i = 0;

  while (i < value.length) {
    const slice = value.slice(i);
    const match = /^(rgb|hsl)\(/i.exec(slice);
    if (!match) {
      result += value[i];
      i += 1;
      continue;
    }

    const fnName = match[1].toLowerCase();
    const startArgs = i + match[0].length;
    let depth = 1;
    let j = startArgs;
    while (j < value.length && depth > 0) {
      if (value[j] === '(') depth += 1;
      else if (value[j] === ')') depth -= 1;
      j += 1;
    }

    if (depth !== 0) {
      result += value[i];
      i += 1;
      continue;
    }

    const inner = value.slice(startArgs, j - 1).trim();
    const convertedInner = rewriteSpaceColorSyntax(inner);

    // Split top-level `/` (outside nested parens like var(...))
    let slashIndex = -1;
    let parenDepth = 0;
    for (let k = 0; k < convertedInner.length; k += 1) {
      const ch = convertedInner[k];
      if (ch === '(') parenDepth += 1;
      else if (ch === ')') parenDepth -= 1;
      else if (ch === '/' && parenDepth === 0) {
        slashIndex = k;
        break;
      }
    }

    if (slashIndex !== -1) {
      const channelsPart = convertedInner.slice(0, slashIndex).trim();
      const alphaPart = convertedInner.slice(slashIndex + 1).trim();
      const channels = channelsPart.includes(',')
        ? channelsPart
        : channelsPart.split(/\s+/).join(', ');
      result += `${fnName}a(${channels}, ${alphaPart})`;
    } else if (!convertedInner.includes(',')) {
      const channels = convertedInner.split(/\s+/).join(', ');
      result += `${fnName}(${channels})`;
    } else {
      result += `${fnName}(${convertedInner})`;
    }

    i = j;
  }

  return result;
}

export function rewriteLegacyCssValue(value) {
  let out = rewriteSpaceColorSyntax(value);
  out = out.replace(
    /(^|[\s,:])(#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{4}))(?![0-9a-fA-F_-])/g,
    (_, prefix, hex) => `${prefix}${expandHexAlpha(hex)}`
  );
  return out;
}

export function rewriteLegacySelector(selector) {
  let out = selector.replace(
    /\[hidden\]:where\(:not\(\[hidden=(?:["'])?until-found(?:["'])?\]\)\)/g,
    '[hidden]'
  );
  while (/:where\(([^()]*)\)/.test(out)) {
    out = out.replace(/:where\(([^()]*)\)/g, '$1');
  }
  return out;
}

export default function postcssTizenCompat() {
  return {
    postcssPlugin: 'postcss-tizen-compat',
    OnceExit(root) {
      root.walkRules((rule) => {
        if (rule.selector.includes(':where(')) {
          rule.selector = rewriteLegacySelector(rule.selector);
        }
      });

      root.walkDecls((decl) => {
        const nextValue = rewriteLegacyCssValue(decl.value);
        if (nextValue !== decl.value) {
          decl.value = nextValue;
        }

        if (decl.prop === 'gap' && decl.parent) {
          const hasGridGap = decl.parent.some(
            (node) => node.type === 'decl' && node.prop === 'grid-gap'
          );
          if (!hasGridGap) {
            decl.cloneBefore({ prop: 'grid-gap', value: decl.value });
          }
        }
      });
    },
  };
}

postcssTizenCompat.postcss = true;
