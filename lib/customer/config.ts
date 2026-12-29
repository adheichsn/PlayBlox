// Registration is opt-in until the owner has configured and tested Auth email.
export const isCustomerAuthEnabled = (
  env: Record<string, string | undefined> = process.env,
) => env.CATALOG_MODE !== "demo" && env.CUSTOMER_AUTH_ENABLED === "true";
