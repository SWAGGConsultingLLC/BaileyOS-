'use client';

import React, { useEffect, useState } from 'react';
import { CompassCockpit } from '@/components/ui-view/CompassCockpit';
import { suiteSupabase } from '@/lib/supabaseBrowser';

export function UiViewApp() {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const client = suiteSupabase();
    if (!client) return;
    client.auth.getSession().then(({ data }) => {
      setToken(data.session?.access_token || null);
    }).catch(() => setToken(null));
  }, []);

  return <CompassCockpit token={token} embedded />;
}
