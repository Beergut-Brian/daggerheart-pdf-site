import { test } from "@playwright/test";

/**
 * For specs that test logic, not layout: run them at desktop only. Phone-by-nature tests keep running on the phone:
 * pass a pattern for their titles (e.g. /^phone:/).
 */
export function desktopOnly(keepOnPhone?: RegExp) {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "desktop-1440" && !(keepOnPhone && keepOnPhone.test(info.title)), "logic only: checked at desktop");
  });
}
