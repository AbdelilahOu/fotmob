// Bindings of the app Worker (packages/infra/alchemy.run.ts). `StaticSite` binds the web build as
// `ASSETS`; there are no variables, secrets or storage bindings (ADR-005).
declare global {
  interface Env {
    ASSETS: Fetcher;
  }
}

export {};
