import { GameDirectory } from "@/components/catalog";
import { Breadcrumb } from "@/components/ui";
export const metadata = { title: "Katalog game" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  return (
    <div className="wrap inner-page">
      <Breadcrumb items={[{ label: "Katalog game" }]} />
      <h1 className="page-title">Jelajahi game Roblox</h1>
      <p className="muted mb-5">
        Temukan gamepass, boost, crate, dan item pilihan.
      </p>
      <GameDirectory initialQuery={typeof q === "string" ? q : ""} />
    </div>
  );
}
