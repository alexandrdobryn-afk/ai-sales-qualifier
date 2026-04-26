export const DEMO_COOKIE_NAME = "ai_sales_demo_access";
export const DEMO_COOKIE_MAX_AGE = 60 * 60 * 12;

export async function createDemoAccessToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`ai-sales-qualifier:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
