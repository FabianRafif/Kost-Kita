import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";

export default function FavoritLoading() {
  return (
    <div className="min-h-screen bg-white pb-24">
      <MarketplaceNav />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6 animate-pulse">
        <div className="h-8 w-52 rounded-xl bg-slate-100" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-[22px] bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
