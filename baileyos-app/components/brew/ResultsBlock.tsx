import React from 'react';

type Row = { option: string; label: string; count: number; percent: number };

export function ResultsBlock({ total, options }: { total: number; options: readonly Row[] }) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-bold tracking-widest text-gray-400">RESULTS</h2>
      <p className="mt-2 text-gray-200">Verified votes: {total}</p>
      <ul className="mt-2 space-y-1 text-gray-300">
        {options.map(item => (
          <li key={item.option}>{item.option}. {item.label}: {item.count} ({item.percent}%)</li>
        ))}
      </ul>
    </section>
  );
}
