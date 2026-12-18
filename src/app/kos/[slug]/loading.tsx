export default function PropertyDetailLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 animate-pulse">
      <div className="mx-auto max-w-6xl sm:pt-4 sm:px-6">
        <div className="h-72 sm:h-96 w-full bg-slate-200 sm:rounded-3xl" />
      </div>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 -mt-5 sm:mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-3xl bg-white p-6 space-y-4 border border-slate-100">
            <div className="h-6 w-40 rounded-full bg-slate-100" />
            <div className="h-8 w-3/4 rounded-xl bg-slate-100" />
            <div className="h-4 w-1/2 rounded-lg bg-slate-100" />
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="h-16 rounded-2xl bg-slate-100" />
              <div className="h-16 rounded-2xl bg-slate-100" />
              <div className="h-16 rounded-2xl bg-slate-100" />
            </div>
            <div className="h-32 rounded-2xl bg-slate-100" />
          </div>
          <div className="hidden lg:block lg:col-span-4 h-72 rounded-3xl bg-white border border-slate-100" />
        </div>
      </div>
    </div>
  );
}
