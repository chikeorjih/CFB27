// Static "demo" build (see scripts/build-demo.mjs) - a read-only snapshot of
// one dynasty exported as plain HTML for GitHub Pages. Both values are
// inlined at build time, so the normal local app (no env set) is unaffected:
// IS_DEMO is false and asset() is a no-op.
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === "1";
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Root-relative public asset URLs ("/img/...") used in plain <img>, CSS
// url() and unoptimized next/image don't get Next's basePath applied
// automatically - route them through here so they resolve under a project
// Pages site (https://<user>.github.io/<repo>/img/...).
export function asset(p: string): string {
  return `${BASE_PATH}${p}`;
}
