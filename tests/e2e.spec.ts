import { expect, test } from '@playwright/test';

test.describe('Transformer Quest End-to-End & Responsive Verification', () => {
  test('renders landing page cleanly on mobile and desktop without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Master Transformer Architecture/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Join a Game/i })).toBeVisible();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflowMobile).toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflowDesktop).toBe(false);
  });

  test('navigates all 7 simulations in Interactive Learning Playground', async ({ page }) => {
    await page.goto('/playground');
    await expect(page.getByText('Simulation 01 — Tokenization')).toBeVisible();

    await page.getByRole('button', { name: /2\. Embeddings/i }).click();
    await expect(page.getByText('Simulation 02 — Token Embeddings')).toBeVisible();

    await page.getByRole('button', { name: /3\. Positional Encoding/i }).click();
    await expect(page.getByText('Simulation 03 — Positional Encoding')).toBeVisible();

    await page.getByRole('button', { name: /4\. Self-Attention/i }).click();
    await expect(page.getByText('Simulation 04 — Self-Attention')).toBeVisible();

    await page.getByRole('button', { name: /5\. Query, Key & Value/i }).click();
    await expect(page.getByText('Simulation 05 — Query, Key & Value')).toBeVisible();

    await page.getByRole('button', { name: /6\. Multi-Head Attention/i }).click();
    await expect(page.getByText('Simulation 06 — Multi-Head Attention')).toBeVisible();

    await page.getByRole('button', { name: /7\. Full Architecture/i }).click();
    await expect(page.getByText('Simulation 07 — Original Transformer Architecture')).toBeVisible();
  });

  test('completes a Practice Mode question with instant conceptual explanation', async ({ page }) => {
    await page.goto('/practice');
    await page.getByRole('button', { name: /Start Practice Session/i }).click();
    await expect(page.getByText(/Which mechanism is central to Transformer architecture\?/i)).toBeVisible();
    await page.getByRole('button', { name: /Option A \(Triangle\): Attention/i }).click();
    await expect(page.getByText('Correct!')).toBeVisible();
    await expect(
      page.getByText(/Attention helps the model determine which tokens are relevant/i)
    ).toBeVisible();
  });

  test('runs live multiplayer classroom flow between Professor Host and Student', async ({
    browser,
  }) => {
    const hostContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const studentContext = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const hostPage = await hostContext.newPage();
    const studentPage = await studentContext.newPage();

    // 1. Professor signs in and creates a quiz session
    await hostPage.goto('/host/login');
    await hostPage.getByLabel('Username').fill('professor');
    await hostPage.getByLabel('Password').fill('transformer-quest-admin');
    await hostPage.getByRole('button', { name: /Sign In to Host Dashboard/i }).click();

    await expect(hostPage.getByText('Professor Control Center')).toBeVisible();
    const [createResp] = await Promise.all([
      hostPage.waitForResponse(
        (res) => res.url().endsWith('/api/sessions') && res.request().method() === 'POST'
      ),
      hostPage.getByRole('button', { name: /Generate PIN & Open Lobby/i }).click(),
    ]);
    const createdJson = (await createResp.json()) as { pinCode: string };
    const pinCode = createdJson.pinCode;
    await expect(hostPage.getByText(`PIN: ${pinCode}`)).toBeVisible();

    // 2. Student joins on mobile viewport via PIN
    const studentName = `E2E Student ${Date.now().toString().slice(-4)}`;
    await studentPage.goto('/join');
    await studentPage.getByLabel('6-Digit Game PIN').fill(pinCode);
    await studentPage.getByLabel('Your Name or Nickname').fill(studentName);
    await studentPage.getByRole('button', { name: /Enter Game Lobby/i }).click();
    await expect(studentPage.getByText("You're in the Lobby!")).toBeVisible();

    // Host sees connected student
    await expect(hostPage.getByText(studentName)).toBeVisible();

    // 3. Host starts quiz; Student sees Question 1 and answers Option A
    await hostPage.getByRole('button', { name: /Start Quiz/i }).click();
    await expect(
      studentPage.getByText(/Which mechanism is central to Transformer architecture\?/i)
    ).toBeVisible();

    await studentPage.getByRole('button', { name: /Option [ABCD] .*: Attention/i }).click();

    // 4. Host reveals answer; Student gets immediate feedback
    await hostPage.getByRole('button', { name: /Reveal Answer/i }).click();
    await expect(studentPage.getByText('Correct Answer!')).toBeVisible();

    // 5. Host terminates quiz and checks Analytics & CSV tab
    await hostPage.getByRole('button', { name: /Terminate Quiz/i }).click();
    await expect(studentPage.getByText('Quiz Complete!')).toBeVisible();

    await hostPage.getByRole('button', { name: /Analytics & CSV/i }).click();
    await expect(hostPage.getByText('Rule-Based Learning Gap Analysis')).toBeVisible();
    await expect(hostPage.getByRole('button', { name: /Student Performance CSV/i })).toBeVisible();

    await hostContext.close();
    await studentContext.close();
  });
});
