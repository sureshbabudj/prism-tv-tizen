export function rewriteLegacySelector(selector: string): string;
export function rewriteSpaceColorSyntax(value: string): string;
export function rewriteLegacyCssValue(value: string): string;
export default function postcssTizenCompat(): {
  postcssPlugin: string;
  OnceExit: (root: unknown) => void;
};
