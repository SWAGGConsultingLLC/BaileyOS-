'use client';

import React, { useEffect, useState } from 'react';
import { BrewLogo } from '@/components/BrewLogo';
import { questionPath, showActiveCard } from '@/lib/brew/questions';

type ActiveCard = { id?: unknown; prompt?: unknown; fallback?: unknown };

export function ActiveQuestion() {
  const [question, setQuestion] = useState<ActiveCard | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch('/api/brew/active', { cache: 'no-store' }).then(res => res.json()).then(body => {
      if (!cancel) setQuestion(body);
    }).catch(() => undefined);
    return () => { cancel = true; };
  }, []);

  if (!showActiveCard(question) || typeof question?.id !== 'string' || typeof question.prompt !== 'string') return null;
  return (
    <section className="mt-5 rounded-2xl border border-gray-800 p-4" aria-labelledby="active-question-heading">
      <BrewLogo size={64} />
      <h2 id="active-question-heading" className="mt-3 text-lg font-semibold text-white">Question #{question.id}</h2>
      <p className="mt-2 text-gray-300">{question.prompt}</p>
      <a className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" href={questionPath(question.id)}>Open Question #{question.id}</a>
    </section>
  );
}
