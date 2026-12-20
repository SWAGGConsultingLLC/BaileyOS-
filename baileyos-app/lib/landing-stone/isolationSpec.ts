/**
 * Phone-readable AG-ISOLATION-001 rules for the type-check quarantine drawer.
 * The formal document is docs/AG-ISOLATION-001.md.
 */

export const ISOLATION_SPEC_ID = 'AG-ISOLATION-001';
export const ISOLATION_SPEC_TITLE = 'Random & Multi-AI Input Isolation Protocol v1.0';

export const ISOLATION_SPEC_SECTIONS: ReadonlyArray<{ heading: string; body: string[] }> = [
  {
    heading: 'Layer 1 — Quarantine Entry (QUARANTINED / PENDING)',
    body: [
      'All random, external, voice, or advisor-supplied inputs enter an isolated plain-text buffer.',
      'Zero HTML or script execution. Zero automatic tool execution. Zero write path to main, Supabase, or live telemetry.',
      'PENDING means nothing has been inspected. QUARANTINED means the text sits in the isolated buffer.',
    ],
  },
  {
    heading: 'Layer 2 — Deterministic Gate (Jude 1 Pre-Flight Filter)',
    body: [
      'Unicode NFC normalization, then control-character and zero-width stripping.',
      'HTML and script tags are neutralized. The preview stays plain text and is never rendered as HTML.',
      'Payload cap is 16,000 characters. An oversize payload stays HOLD.',
      'Jude 1 checks still flag “and drop it” as Anthropic, adjacent article collisions, and repeated words.',
      'Deterministic flags cover role-spoofing, fake system or tool directives, instruction override, raw HTML/script tags, and credential or secret-exfiltration prompts.',
      'Schema checks require an allowed source tag and a string payload.',
    ],
  },
  {
    heading: 'Layer 3 — Fail-Closed Hold & Steward Promotion (ABSCS81)',
    body: [
      'Default posture is fail-closed HOLD.',
      'Only Steward ABSCS81 can Promote to Advisor Packet or Drop.',
      'An Advisor Packet is read-only. It carries the source label, UTC timestamp, SHA-256 digest, and sanitized text.',
      'When injection or other hard-flag patterns are present, Promote stays HOLD unless Steward ABSCS81 checks Wrap as quoted untrusted data only.',
      'Every decision appends a local tamper-evident decision record: chained SHA-256 over canonical sorted JSON, 28-day lunar retention cap, zero central PII storage.',
    ],
  },
  {
    heading: 'Multi-LLM Seat Alignment',
    body: [
      'Seat A — Grok, Seat B — Gemini, Seat C — GitHub Models / Copilot, Seat D — Kimi, and Seat E — Claude are read-only advisory seats under Steward ABSCS81.',
      'A seat may supply text. A seat may not Promote, Drop, write main, write Supabase, or run a tool from this lane.',
    ],
  },
  {
    heading: 'Status labels',
    body: [
      'PENDING, QUARANTINED, HOLD, CONDITIONS SATISFIED, NO ACTIVE VETO, QUORUM INCOMPLETE.',
      'CONDITIONS SATISFIED and NO ACTIVE VETO are factual labels. They are not a send order.',
    ],
  },
];
