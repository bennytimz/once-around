import { expect, test, type Page } from "@playwright/test";

// Three people form a Family Ring on three devices, pass a gift all the way
// around the table, and the recipient unwraps it.

async function passOnWhenHeld(page: Page, text: string) {
  const tie = page.getByRole("button", { name: "Tie on my wish & pass it on" });
  await expect(tie).toBeVisible({ timeout: 30_000 });
  await page.getByLabel(/Your wish for/).first().fill(text);
  await tie.click();
}

test("a gift sails once around a real three-person table and is unwrapped", async ({ browser }) => {
  const mum = await (await browser.newContext()).newPage();
  const dad = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  const tobi = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();

  // Mum hosts.
  await mum.goto("/family");
  await mum.getByLabel("Your name").first().fill("Mum");
  await mum.getByRole("button", { name: "Start the ring" }).click();
  await mum.waitForURL(/\/family\/[A-Z]{5}$/);
  const code = mum.url().split("/").pop()!;
  await expect(mum.getByRole("button", { name: "Wrap a gift" })).toBeVisible({ timeout: 20_000 });

  // Dad and Tobi join on their phones.
  for (const [page, name] of [
    [dad, "Dad"],
    [tobi, "Tobi"],
  ] as const) {
    await page.goto(`/family/${code}`);
    await page.getByLabel("Your name").fill(name);
    await page.getByRole("button", { name: "Join the ring" }).click();
    await expect(page.getByRole("button", { name: "Wrap a gift" })).toBeVisible({ timeout: 20_000 });
  }

  // Mum wraps a red gift for Tobi, with a secret inside.
  await mum.getByRole("button", { name: "Wrap a gift" }).click();
  await mum.getByRole("radio", { name: /Red ribbon/ }).click();
  await mum.getByRole("button", { name: /^Tobi/ }).click();
  await mum.getByRole("button", { name: "Next" }).click();
  await mum.getByLabel(/Your wish for Tobi/).fill("Happy Christmas, my darling.");
  await mum.getByLabel(/Tuck something inside/).fill("Driving lessons, starting January!");
  await mum.getByRole("button", { name: "Next" }).click();
  await mum.getByRole("button", { name: "Wrap it & set sail" }).click();

  // It sails to Dad (Tobi is the recipient, so the table skips them). Dad can't keep it.
  await passOnWhenHeld(dad, "So proud of you, Tobi.");

  // Once around: it comes home to Tobi, who unwraps it.
  const unwrap = tobi.getByRole("button", { name: "Unwrap", exact: true });
  await expect(unwrap).toBeVisible({ timeout: 30_000 });
  await unwrap.click();
  await expect(tobi.getByRole("heading", { name: "A gift for Tobi" })).toBeVisible();
  await tobi.getByRole("button", { name: "Pull the ribbon", exact: true }).click();
  await expect(tobi.getByText("Driving lessons, starting January!")).toBeVisible({ timeout: 60_000 });
  await expect(tobi.getByText("So proud of you, Tobi.")).toBeVisible();
  await expect(tobi.getByText("Happy Christmas, my darling.")).toBeVisible();

  // The host can unwrap it together on the big screen.
  await mum.getByRole("button", { name: /Unwrap together \(1\)/ }).click();
  await expect(mum.getByRole("heading", { name: "A gift for Tobi" })).toBeVisible();
  await expect(dad.getByText("Look up at the big screen!")).toBeVisible();
});

test("a judge alone completes the loop with the elves", async ({ page }) => {
  await page.goto("/family");
  await page.getByLabel("Your name").first().fill("Judge");
  await page.getByRole("button", { name: "Start the ring" }).click();
  await page.waitForURL(/\/family\/[A-Z]{5}$/);
  await page.getByRole("button", { name: "Practice with the elves" }).click();
  await expect(page.getByText(/Kula moment/).first()).toBeVisible({ timeout: 15_000 });
  await passOnWhenHeld(page, "A wish from the judge.");
  await expect(page.getByText("A gift came home to you")).toBeVisible({ timeout: 40_000 });
  await page.getByRole("button", { name: /Unwrap together/ }).click();
  await expect(page.getByRole("heading", { name: /A gift for/ })).toBeVisible();
});

test("gift links unfurl with Open Graph tags", async ({ request }) => {
  const res = await request.get("/sea");
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain('property="og:image"');
  const og = await request.get("/og/home.png");
  expect(og.headers()["content-type"]).toBe("image/png");
});
