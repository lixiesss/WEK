import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
const code = "QA-" + randomUUID().slice(0, 8).toUpperCase();
async function signIn(page: Page, role = "owner") {
  await page.goto("/");
  await page.getByLabel("Nama pengguna").fill(role);
  await page
    .locator("input[name=password]")
    .fill(process.env["WEK_" + role.toUpperCase() + "_PASSWORD"]!);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page.getByRole("heading", { name: "Dasbor" })).toBeVisible();
}
test("operational pages fit desktops and phones", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.screenshot({ path: "test-results/login.png" });
  await signIn(page);
  for (const [i, path] of [
    "/",
    "/pengiriman",
    "/pelanggan",
    "/laporan",
    "/tarif",
    "/pengguna",
    "/audit",
    "/pengiriman/baru",
  ].entries()) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    for (const width of [1440, 1024, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      if ([1440, 390].includes(width))
        await page.screenshot({
          path: "test-results/page-" + i + "-" + width + ".png",
        });
      expect
        .soft(
          await page.evaluate(() => document.body.scrollWidth),
          path + " at " + width,
        )
        .toBeLessThanOrEqual(width);
    }
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 1280, height: 920 });
  await page.goto("/");
  await expect(page.locator("main h1")).toBeVisible();
  await page.screenshot({ path: "test-results/dark.png" });
  expect(errors).toEqual([]);
});
test("new receipt to settlement, profile and variable print overlay", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Pengiriman baru" }).click();
  await page.getByLabel("Nomor resi").fill(code);
  await page.getByLabel("Pesawat").check();
  await page.getByLabel("Nama pengirim").fill("Maya");
  await page
    .getByRole("option", { name: /Maya Lestari/ })
    .first()
    .click();
  await page.getByLabel("Nama penerima").fill("Penerima Uji");
  await page.getByLabel("Isi kiriman").fill("Dokumen");
  for (const [name, value] of Object.entries({
    "Berat aktual": "1,2",
    Panjang: "10",
    Lebar: "10",
    Tinggi: "10",
  }))
    await page.getByRole("textbox", { name }).fill(value);
  await page.getByRole("button", { name: "Salin koli 1" }).click();
  await page.getByLabel("Terusan").fill("5000");
  await page.getByLabel("Bayar Tujuan").check();
  await expect(page.locator(".entry-total")).toContainText("65.000");
  await page.getByRole("button", { name: "Simpan pengiriman" }).click();
  await expect(page.locator("h1")).toContainText(code);
  page.on("dialog", (d) => d.accept());
  await page.getByText("Catat pelunasan").click();
  await expect(page.locator(".badge")).toHaveText("Lunas");
  await expect(page.getByText(/Pembayaran · Bayar Tujuan/)).toBeVisible();
  await page
    .getByRole("button", { name: /kalibrasi/i })
    .first()
    .click();
  await page.getByLabel("Nama profil printer").fill("Uji QA");
  await page.getByRole("button", { name: "Simpan profil" }).click();
  await page.evaluate(() => {
    window.print = () => {
      document.documentElement.dataset.printed =
        document.querySelector(".wek-print-page")?.textContent || "";
    };
  });
  await page.getByRole("button", { name: "Cetak resi" }).click();
  await expect(page.getByLabel("Alasan cetak ulang")).toBeVisible();
  const output = await page.locator("html").getAttribute("data-printed");
  expect(output).toContain("65.000");
  expect(output).not.toContain(code);
  await expect(
    page.getByRole("button", { name: "Cetak ulang" }),
  ).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 850 });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "Gunakan kontak & rute" }).click();
  await expect(page.getByLabel("Nomor resi")).toHaveValue("");
  await expect(page.getByLabel("Nama penerima")).toHaveValue("Penerima Uji");
  await expect(page.getByLabel("Pesawat")).toBeChecked();
  await expect(page.getByLabel("Bayar Tujuan")).not.toBeChecked();
  await page.goto("/laporan?q=" + code);
  await expect(page.locator("table tbody tr")).toHaveCount(1);
  const csv = await page.request.get("/api/export?q=" + code);
  expect((await csv.text()).trim().split("\n")).toHaveLength(2);
  expect(await csv.text()).toContain(code);
  const excel = await page.request.get("/api/export?format=xlsx&q=" + code);
  expect((await excel.body()).subarray(0, 2).toString()).toBe("PK");
});
test("owner creates and edits a contact and a tariff version", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/pelanggan");
  await page.getByRole("button", { name: "Tambah pelanggan" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nama").fill(code);
  await dialog.getByLabel("Alamat").fill("Uji lama");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  const customerRow = page.getByRole("row").filter({ hasText: code });
  await customerRow.getByRole("button", { name: "Ubah" }).click();
  await dialog.getByLabel("Alamat").fill("Uji baru");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(customerRow).toContainText("Uji baru");
  await page.goto("/tarif");
  const tariffRow = page
    .getByRole("row")
    .filter({ hasText: "Banjarmasin" })
    .filter({ hasText: "Pesawat" });
  await tariffRow.getByRole("button", { name: "Ubah" }).click();
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(page.getByText("Perubahan tersimpan.")).toBeVisible();
  await page.goto("/pengguna");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  await dialog.getByLabel("Nama lengkap").fill("Petugas uji");
  await dialog.getByLabel("Nama pengguna").fill(code.toLowerCase());
  await dialog.getByLabel("Kata sandi baru").fill(randomUUID());
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: code.toLowerCase() });
  await row.getByRole("button", { name: "Ubah" }).click();
  await dialog.getByLabel("Status").selectOption("no");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(row).toContainText("Nonaktif");
});
test("staff cannot administer or export, logout revokes access", async ({
  page,
}) => {
  await signIn(page, "staff");
  expect((await page.request.get("/api/export")).status()).toBe(403);
  const res = await page.request.post("/api/tariff", {
    headers: { Origin: "http://127.0.0.1:3101" },
    data: {},
  });
  expect(res.status()).toBe(403);
  await page.goto("/pengguna");
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Akses khusus",
  );
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page.getByLabel("Nama pengguna")).toBeVisible();
  expect((await page.request.get("/api/customers")).status()).toBe(401);
});

test("menu navigation preserves the shell while content is delayed", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("button", { name: "Ubah lebar menu" }).click();
  const sidebar = await page.locator(".sidebar").elementHandle();
  const topbar = await page.locator(".top").elementHandle();
  let delayStarted!: () => void;
  const pending = new Promise<void>((resolve) => {
    delayStarted = resolve;
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/pengiriman\?_rsc=/, async (route) => {
    delayStarted();
    await gate;
    await route.continue();
  });
  await page.getByRole("link", { name: "Pengiriman", exact: true }).click();
  try {
    await pending;
    await expect(page.getByRole("heading", { name: "Dasbor" })).toBeVisible();
    await expect(page.locator(".top")).toBeVisible();
  } finally {
    release();
  }
  await expect(
    page.getByRole("heading", { name: "Pengiriman", exact: true }),
  ).toBeVisible();
  expect(
    await sidebar!.evaluate(
      (node) => node === document.querySelector(".sidebar"),
    ),
  ).toBe(true);
  expect(
    await topbar!.evaluate((node) => node === document.querySelector(".top")),
  ).toBe(true);
  await expect(page.locator(".shell")).toHaveClass(/compact/);
  await page
    .getByRole("textbox", { name: "Cari resi atau pelanggan" })
    .fill("SIM-24595");
  await page
    .getByRole("textbox", { name: "Cari resi atau pelanggan" })
    .press("Enter");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  expect(
    await topbar!.evaluate((node) => node === document.querySelector(".top")),
  ).toBe(true);
  let reportStarted!: () => void;
  const reportPending = new Promise<void>((resolve) => {
    reportStarted = resolve;
  });
  let releaseReport!: () => void;
  const reportGate = new Promise<void>((resolve) => {
    releaseReport = resolve;
  });
  await page.route(/\/laporan\?_rsc=/, async (route) => {
    reportStarted();
    await reportGate;
    await route.continue();
  });
  await page.getByRole("link", { name: "Laporan", exact: true }).click();
  try {
    await reportPending;
    await expect(
      page.getByRole("heading", { name: "Pengiriman", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".sidebar")).toBeVisible();
    await expect(page.locator(".top")).toBeVisible();
  } finally {
    releaseReport();
  }
  await expect(
    page.getByRole("heading", { name: "Laporan", exact: true }),
  ).toBeVisible();
  expect(
    await sidebar!.evaluate(
      (node) => node === document.querySelector(".sidebar"),
    ),
  ).toBe(true);
  expect(
    await topbar!.evaluate((node) => node === document.querySelector(".top")),
  ).toBe(true);
});
