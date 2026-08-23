import { test, expect } from '@playwright/test';

// Connections feature: webhook targets + publish sheet + Metricool check.
// All network calls are intercepted — no real external services are touched.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': '*',
};

test('webhooks: add target in Settings, test-send, then publish a library asset', async ({ page }) => {
  const posted: any[] = [];
  await page.route('https://hooks.example.test/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS_HEADERS });
    }
    posted.push(JSON.parse(req.postData() ?? '{}'));
    return route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      json: { ok: true },
    });
  });

  await page.goto('/');
  await page.getByRole('button', { name: /open studio|enter/i }).first().click();

  // Settings → Connections: add a webhook target
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const conn = page.getByTestId('connections-section');
  await expect(conn).toBeVisible();
  await conn.getByPlaceholder('Name').fill('My Zap');
  await conn.getByPlaceholder(/hooks\.zapier\.com/).fill('https://hooks.example.test/abc');
  await conn.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(conn.getByText('My Zap')).toBeVisible();

  // Test-send delivers a valid payload
  await conn.getByRole('button', { name: /send test/i }).click();
  await expect(conn.getByText(/delivered/i)).toBeVisible({ timeout: 10_000 });
  expect(posted).toHaveLength(1);
  expect(posted[0].source).toBe('creativeos');
  expect(posted[0].draft.text.length).toBeGreaterThan(0);

  // Create an asset in demo mode (Write tool), save it to the library
  await page.getByRole('button', { name: 'Command Center' }).click();
  await page.getByRole('button', { name: /scripts, hooks/i }).click();
  await page.getByRole('textbox').first().fill('Publish caption test');
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.getByRole('button', { name: /copy/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /save/i }).first().click();

  // Library → hover card → Publish → sheet → Webhook pane → send
  await page.getByRole('button', { name: 'Asset Library' }).click();
  const card = page.locator('.group', { hasText: 'Publish caption test' }).first();
  await card.hover();
  await card.getByRole('button', { name: 'Publish', exact: true }).click();

  const sheet = page.getByTestId('publish-sheet');
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Webhook', exact: true }).click();
  await sheet.getByTestId('webhook-send').click();
  await expect(sheet.getByText(/delivered/i)).toBeVisible({ timeout: 10_000 });

  expect(posted).toHaveLength(2);
  expect(posted[1].source).toBe('creativeos');
  expect(posted[1].draft.text.length).toBeGreaterThan(0);
  expect(posted[1].asset?.dataText?.length ?? 0).toBeGreaterThan(0);
});

test('metricool: check connection lists brands (mocked API)', async ({ page }) => {
  await page.route('https://app.metricool.com/api/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS_HEADERS });
    }
    return route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      json: [{ blogId: 12345, label: 'My Test Brand' }],
    });
  });

  await page.goto('/');
  await page.getByRole('button', { name: /open studio|enter/i }).first().click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();

  const conn = page.getByTestId('connections-section');
  await expect(conn).toBeVisible();
  await conn.getByPlaceholder('API token').fill('test-token');
  await conn.getByPlaceholder('User ID').fill('999');
  await conn.getByRole('button', { name: /check connection/i }).click();

  // Brand list appears; selecting one stores it
  await expect(conn.getByRole('button', { name: /my test brand/i })).toBeVisible({ timeout: 10_000 });
  await conn.getByRole('button', { name: /my test brand/i }).click();
  await expect(conn.getByText(/connected/i)).toBeVisible();
});
