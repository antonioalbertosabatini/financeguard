import { expect, test, type Page } from "@playwright/test";
import {
  collectErrors,
  createLocalVault,
  expectNoHorizontalOverflow,
  seedDemoData,
  unlock,
} from "./helpers";

/**
 * Smoke test of the restyled UI: every section renders without console
 * errors or horizontal overflow on phone and desktop, in light and dark.
 * Screenshots are saved under test-results/ for manual review.
 */

const SECTIONS: { key: string; path: string; heading: RegExp }[] = [
  { key: "d", path: "/", heading: /Dashboard/ },
  { key: "t", path: "/transactions", heading: /Transazioni/ },
  { key: "a", path: "/accounts", heading: /Conti/ },
  { key: "b", path: "/budget", heading: /Budget/ },
  { key: "p", path: "/plans", heading: /Piani di accumulo|PAC/ },
  { key: "r", path: "/reports", heading: /Report/ },
  { key: "l", path: "/allocation", heading: /Ripartizione/ },
  { key: "c", path: "/categories", heading: /Categorie/ },
  { key: "e", path: "/data", heading: /Backup|Dati/ },
  { key: "u", path: "/profile", heading: /Profilo/ },
  { key: "s", path: "/settings", heading: /Impostazioni/ },
];

const VIEWPORTS = [
  { name: "small", width: 360, height: 780 },
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
] as const;

/** Client-side navigation via the "G then <key>" shortcut (keeps the vault unlocked). */
async function goTo(page: Page, key: string, path: string) {
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.keyboard.press("g");
  await page.keyboard.press(key);
  await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/(\\?.*)?$" : path}`));
}

test.describe.serial("restyled UI smoke test", () => {
  let page: Page;
  let errors: string[];

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ locale: "it-IT" });
    await createLocalVault(page);
    await seedDemoData(page);
    // The seeding burst re-renders charts hundreds of times; start clean.
    await unlock(page);
    errors = collectErrors(page);
  });

  test.afterAll(async () => {
    await page?.close();
  });

  for (const scheme of ["light", "dark"] as const) {
    for (const viewport of VIEWPORTS) {
      test(`all sections render · ${viewport.name} · ${scheme}`, async () => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.setViewportSize({ width: viewport.width, height: viewport.height });

        for (const section of SECTIONS) {
          await goTo(page, section.key, section.path);
          await expect(page.getByRole("heading", { level: 1 })).toHaveText(section.heading);
          // Skeletons gone = data loaded.
          await expect(page.locator('[role="status"][aria-live="polite"]')).toHaveCount(0);
          await expectNoHorizontalOverflow(page);
          await page.screenshot({
            path: `test-results/screens/${scheme}-${viewport.name}${section.path === "/" ? "/dashboard" : section.path}.png`,
            fullPage: true,
          });
        }
        expect(errors, errors.join("\n")).toEqual([]);
      });
    }
  }

  test("theme follows the system and the manual choice wins", async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/dark/);

    await goTo(page, "s", "/settings");
    await page.getByRole("radio", { name: "Chiaro" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.getByRole("radio", { name: "Sistema" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("command palette navigates and finds transactions", async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press("ControlOrMeta+k");
    const input = page.getByPlaceholder("Cerca sezioni, azioni, movimenti…");
    await expect(input).toBeVisible();

    await input.fill("budget");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/budget/);

    await page.keyboard.press("ControlOrMeta+k");
    await input.fill("enel");
    await expect(page.getByText(/Movimenti del \d{4}/)).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/transactions\?tx=/);
    await expect(page.getByRole("dialog", { name: "Dettaglio transazione" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).not.toHaveURL(/tx=/);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("reports move between months across the year boundary", async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await goTo(page, "r", "/reports");
    const now = new Date();
    const year = now.getFullYear();

    // The demo data includes December of last year, so January can go back.
    await page.getByRole("button", { name: new RegExp(`^Gennaio ${year}, netto`) }).click();
    await expect(page).toHaveURL(new RegExp(`year=${year}&month=1(&|$)`));
    await page.getByRole("button", { name: "Mese precedente" }).click();
    await expect(page).toHaveURL(new RegExp(`year=${year - 1}&month=12`));
    await expect(page.getByRole("combobox", { name: "Anno" })).toHaveText(String(year - 1));

    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(new RegExp(`year=${year}&month=1(&|$)`));
    await page.getByRole("button", { name: "Oggi" }).click();
    await expect(page).toHaveURL(new RegExp(`year=${year}&month=${now.getMonth() + 1}(&|$)`));

    // A category row opens the transactions filtered by category and month.
    await page.getByRole("link", { name: /Apri le transazioni/ }).first().click();
    await expect(page).toHaveURL(/\/transactions/);
    await expect(page.getByText(/^Categoria: /)).toBeVisible();
    await expect(page.getByText(/^Da: /)).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("categories: type tabs, search and delete moving the entries", async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await goTo(page, "c", "/categories");
    const rows = page.getByRole("main").getByRole("listitem");
    await expect(rows.filter({ hasText: "Ristoranti" })).toHaveCount(1);

    await page.getByRole("button", { name: /^Entrate/ }).click();
    await expect(page).toHaveURL(/type=income/);
    await expect(rows.filter({ hasText: "Stipendio" })).toHaveCount(1);
    await page.getByRole("button", { name: /^Uscite/ }).click();

    await page.getByRole("searchbox", { name: "Cerca categoria" }).fill("rist");
    await expect(rows).toHaveCount(1);
    await page.getByRole("searchbox", { name: "Cerca categoria" }).fill("");

    // A category in use asks where to move its entries; cancelling keeps it.
    await page.getByRole("button", { name: "Azioni per Ristoranti" }).click();
    await page.getByRole("menuitem", { name: "Elimina" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    const confirmButton = dialog.getByRole("button", { name: "Sposta ed elimina" });
    await expect(confirmButton).toBeDisabled();
    await dialog.getByRole("button", { name: "Annulla" }).click();
    await expect(dialog).toBeHidden();
    await expect(rows.filter({ hasText: "Ristoranti" })).toHaveCount(1);

    // Moving the entries into Spesa deletes Ristoranti.
    const spesa = rows.filter({ hasText: /^Spesa/ });
    const countText = async () => (await spesa.textContent()) ?? "";
    const before = await countText();
    await page.getByRole("button", { name: "Azioni per Ristoranti" }).click();
    await page.getByRole("menuitem", { name: "Elimina" }).click();
    await dialog.getByRole("radio", { name: "Spesa" }).click();
    await confirmButton.click();
    await expect(dialog).toBeHidden();
    await expect(rows.filter({ hasText: "Ristoranti" })).toHaveCount(0);
    await expect.poll(countText).not.toBe(before);
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
