import React from 'react';

export function CanonAside() {
  return (
    <aside className="rounded-2xl border border-[#C9943A]/50 p-4" aria-label="81 Canon">
      <h2 className="text-sm font-bold tracking-widest text-[#C9943A]">81 CANON</h2>
      <p className="mt-2 text-sm text-gray-200">Free to read. No sign-in. It stays beside the gate.</p>
      <a className="mt-4 inline-flex min-h-12 items-center font-semibold text-white underline" href="/canon">Open the 81 Canon</a>
    </aside>
  );
}
