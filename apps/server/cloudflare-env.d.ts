// Bindings of the app Worker (packages/infra/alchemy.run.ts). `StaticSite` binds the web build as
// `ASSETS`; `LIVE_MATCH` is the `LiveMatch` Durable Object namespace (#10, ADR-012). No
// variables or secrets (ADR-005).
declare global {
  interface Env {
    ASSETS: Fetcher;
    LIVE_MATCH: DurableObjectNamespace;
  }
}

export {};
