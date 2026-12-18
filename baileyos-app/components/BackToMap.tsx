import React from 'react';

export const MAP_HOME = '/';

export function BackToMap({ flush = false }: { flush?: boolean }) {
  return (
    <a className={`${flush ? '' : 'mt-4 '}flex min-h-12 w-full items-center font-semibold text-cyan-300 underline`} href={MAP_HOME}>Back to the map</a>
  );
}
