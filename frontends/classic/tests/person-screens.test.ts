// @vitest-environment node
//
// Every person screen the home dashboard links to has to exist
// (src/shared/person-screens.ts). A string is a string: a route removed with its
// entry left behind is a tile into a blank page, and nothing else would say so.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { PERSON_SCREENS } from "@/shared/person-screens";

const app = join(import.meta.dirname, "..", "src", "app");
// Every page's address: its folders, less the route groups — app/(account)/account/(home)/eid is /account/eid.
const routes = new Set(
  (readdirSync(app, { recursive: true }) as string[])
    .filter((file) => /(^|\/)page\.tsx$/.test(file))
    .map(
      (file) =>
        "/" +
        file
          .split("/")
          .slice(0, -1)
          .filter((part) => !/^\(.*\)$/.test(part))
          .join("/"),
    ),
);

test("each person screen is a page in app/", () => {
  const missing = Object.entries(PERSON_SCREENS).filter(([, path]) => !routes.has(path));
  expect(missing).toEqual([]);
});
