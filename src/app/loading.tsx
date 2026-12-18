import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";

export default function HomeLoading() {
  return (
    <div className="min-h-screen bg-white pb-24">
      <MarketplaceNav hideDesktopHeader />
      <div className="px-4 sm:px-6 lg:px-10 py-6 space-y-6 animate-pulse">
        <div className="mx-auto max-w-[1400px] space-y-6">
          <div className="h-12 w-full rounded-full bg-slate-100" />
          <div className="h-56 sm:h-80 w-full rounded-3xl bg-slate-100" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-72 rounded-[22px] bg-slate-100" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
