import { Providers } from "@/components/providers";
import { Header, Footer, MobileNav } from "@/components/shell";
import { getCatalog } from "@/lib/server/catalog";
import { hasCustomerSessionHint } from "@/lib/customer/session";

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { games, products, skus, categories, announcements, mode, state } =
    await getCatalog();
  const customerHint = await hasCustomerSessionHint();
  return (
    <Providers demo={mode === "demo"}>
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>
      <Header
        customerHint={customerHint}
        {...{
          games,
          products,
          skus,
          categories,
          announcements,
          mode,
          state,
        }}
      />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer demo={mode === "demo"} />
      <MobileNav customerHint={customerHint} />
    </Providers>
  );
}
