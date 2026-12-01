/**
 * «Nexus дээр апп бүтээх»'s code, by the app's kind (docs/APPS.md, MODULES.md, PACKAGES.md, MINI_APPS.md): what an
 * app's repo holds to reach a platform. Code is code — its comments stay English, as the repo's.
 */
export type Kind = "local" | "store" | "package" | "mini";

const mainGo = `// main.go — the app talks to the core only through pkg/nexus
func main() {
    if err := host.Run(host.Options{
        Modules: func(p nexus.Platform) { mymodule.New(p) }, // calls nexus.Register
    }); err != nil {
        log.Fatal(err)
    }
}`;

const moduleIface = `// pkg/nexus — what every app implements
type Module interface {
    ID() string
    Name() string
    Version() string
    Dependencies() []Dependency
    Permissions() []PermissionDefinition   // <app>.read / <app>.manage
    Menus() []MenuDefinition
    RegisterRoutes(r chi.Router, workspaceAuth func(http.Handler) http.Handler)
}`;

const manifest = (extra: string) => `{
  "id": "mn.example.contracts",
  "name": "Contracts",
  "short_name": "Contracts",
  "version": "1.0.0",
  "platform": ">=1.0.0",
  "surfaces": ["org"],
  "labels": { "mn": "Гэрээ" },${extra}
  "menus": [
    { "id": "contracts", "label": "Contracts", "labels": { "mn": "Гэрээ" }, "icon": "file-text", "order": 10 },
    { "id": "contract_list", "parent_id": "contracts", "label": "All contracts",
      "labels": { "mn": "Бүх гэрээ" }, "path": "/apps/contracts", "icon": "list", "order": 10 },
    { "id": "contract_new", "parent_id": "contracts", "label": "New contract",
      "labels": { "mn": "Шинэ гэрээ" }, "path": "/apps/contracts/new", "icon": "plus", "order": 20 }
  ]
}`;

export function buildCode(kind: Kind, site: string): { title: string; code: string }[] {
  if (kind === "local")
    return [
      { title: "main.go", code: mainGo },
      { title: "catalog/manifests/contracts.json", code: manifest("") },
      {
        title: "catalog/apps.json",
        code: `[\n  { "id": "mn.example.contracts", "manifest": "manifests/contracts.json" }\n]\n// a core app: host.Options{ CoreApps: []string{"mn.example.contracts"} }`,
      },
    ];
  if (kind === "store")
    return [
      { title: "pkg/nexus — Module", code: moduleIface },
      { title: "manifest.json", code: manifest("") },
      {
        title: "App Store",
        code: `# seal the manifest, then submit it from the publisher studio:\n#   ${site}/apps/appstore/publisher\n# → in_review → a reviewer publishes → platforms pick it up on their next sync`,
      },
    ];
  if (kind === "package")
    return [
      {
        title: "manifest.json — package",
        code: manifest(`\n  "type": "package",\n  "package": { "image": "registry.example.mn/contracts@sha256:…" },`),
      },
      {
        title: "the image serves",
        code: `GET  /healthz                         → 200\n/api/v1/apps/<slug>/api/…            → your API\n/ui/entry.js                         → your screens\n# its own role and schema nexus_pkg_<slug>, under RLS; installed where PACKAGES_ENABLED=true`,
      },
    ];
  return [
    {
      title: "manifest.json — mini app",
      code: `{\n  "id": "mn.example.shop",\n  "type": "external",\n  "external": { "url": "https://shop.example.mn", "embed": "iframe" },\n  "labels": { "mn": "Дэлгүүр" }\n}`,
    },
    {
      title: "https://shop.example.mn",
      code: `<script src="${site}/miniapp-sdk.js"></script>\n<script type="module">\n  const app = window.NexusMiniApp;\n  // app.launchToken: an id_token — verify it against <issuer>/.well-known/jwks.json\n  await app.ready();\n  await app.setTitle("Shop");\n  app.on("theme-changed", ({ scheme }) => (document.body.dataset.theme = scheme));\n  // app.openLink(url) · app.close()\n</script>`,
    },
  ];
}
