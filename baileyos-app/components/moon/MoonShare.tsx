'use client';

import { useMemo, useState } from 'react';
import {
  MOON_SHARE_BUTTON,
  MOON_SHARE_NAME_HINT,
  MOON_SHARE_NAME_LABEL,
} from '@/lib/moon/copy';
import { linkedInShareHref, moonShareUrl } from '@/lib/moon/share';

export function MoonShare({
  day,
  displayName,
  origin,
}: {
  day: number;
  displayName: string | null;
  origin: string;
}) {
  const [includeName, setIncludeName] = useState(false);
  const href = useMemo(() => {
    const name = includeName ? displayName : null;
    return linkedInShareHref(moonShareUrl(day, name, origin));
  }, [day, displayName, includeName, origin]);

  return (
    <div className="moon-share">
      {displayName ? (
        <label className="moon-share-choice">
          <input
            type="checkbox"
            checked={includeName}
            onChange={event => setIncludeName(event.target.checked)}
          />
          <span>
            {MOON_SHARE_NAME_LABEL}
            <span className="moon-share-hint">{MOON_SHARE_NAME_HINT}</span>
          </span>
        </label>
      ) : null}
      <a className="btn btn-secondary" href={href} target="_blank" rel="noreferrer">
        {MOON_SHARE_BUTTON}
      </a>
    </div>
  );
}
