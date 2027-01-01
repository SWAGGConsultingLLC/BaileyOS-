'use client';

import React from 'react';
import { ProviderButton } from '@/components/ProviderButton';

export function LinkedInButton({ href, label, onClick, variant = 'default' }: { href: string; label: string; onClick?: () => void; variant?: 'default' | 'gate' }) {
  return <ProviderButton href={href} label={label} provider="linkedin_oidc" onClick={onClick} variant={variant} />;
}
