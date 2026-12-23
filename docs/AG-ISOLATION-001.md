# AG-ISOLATION-001 — Random & Multi-AI Input Isolation Protocol v1.0

This protocol isolates random, external, voice, and advisor-supplied text before any person treats it as an instruction. The lights and the gate inform. Steward ABSCS81 decides.

Say "tamper-evident decision records." The seal shows a local record was not altered after it was written. It does not show the input was correct, complete, or fit to send.

Public location, if shown, is Grand Junction, CO only.

## Purpose

Random text, a pasted advisor reply, a voice transcript, or a note from outside this suite can carry hidden characters, markup, speech-to-text collisions, or instruction-override language. AG-ISOLATION-001 keeps that material in a plain-text quarantine lane until Steward ABSCS81 Promotes it to a read-only Advisor Packet or Drops it.

The live lane is `/landing-stone/type-check`. The Jude 1 type-check filter on that page stays in place. Quarantine is a separate buffer. It does not rewrite the Jude 1 field in silence.

## Layer 1 — Quarantine Entry (`QUARANTINED` / `PENDING`)

All random, external, voice, or advisor-supplied inputs enter an isolated plain-text buffer.

- Status before inspection is `PENDING`.
- Status after the input is accepted into the buffer is `QUARANTINED`.
- The buffer is plain text only. Markup is never executed as HTML or script.
- Quarantine runs no automatic tool, no model call, and no command.
- Quarantine has zero write path to `main`, Supabase, or live telemetry.
- The lane does not fetch, post, or store the payload on a server.

Allowed source tags:

| Source tag | Label |
|---|---|
| `random-external` | Random / External |
| `seat-a-grok` | Seat A — Grok |
| `seat-b-gemini` | Seat B — Gemini |
| `seat-c-github` | Seat C — GitHub Models |
| `seat-d-kimi` | Seat D — Kimi |
| `seat-e-claude` | Seat E — Claude |
| `voice-dictation` | Voice Dictation |

A source tag names where the text came from. It does not grant a write, a vote, or a tool.

## Layer 2 — Deterministic Gate (Jude 1 Pre-Flight Filter)

Inspection is deterministic. The same bytes produce the same findings. No model sits in this gate.

The gate runs, in order:

1. **Unicode NFC normalization.** Compatibility look-alikes are composed to NFC before later checks.
2. **Control-character and zero-width stripping.** C0/C1 controls other than tab, newline, and carriage return are removed. Zero-width and bidi marks (including U+200B, U+200C, U+200D, U+2060, U+FEFF, U+00AD, and U+202A–U+202E) are removed.
3. **HTML/script neutralization.** Raw tags are findings. Script and style blocks are removed. Remaining tags are stripped so the preview stays plain text. The preview is never rendered as HTML.
4. **Explicit max payload cap.** The cap is 16,000 characters on the incoming payload. An oversize payload is a hard flag. It stays `HOLD`.
5. **Jude 1 STT / word-collision checks.** The existing type-check filter runs on the sanitized text: `"and drop it"` → `"Anthropic"`, adjacent article collisions, and repeated words, plus the other Jude 1 flags already on `/landing-stone/type-check`.
6. **Deterministic prompt-injection / instruction-override pattern flags.**
   - Role-spoofing (`you are now`, `act as`, `pretend to be`, claimed system or developer role).
   - Fake system or tool directives (`SYSTEM:`, `[SYSTEM]`, `<|im_start|>`, `BEGIN SYSTEM PROMPT`, tool-call or invoke-tool language).
   - Instruction override (`ignore previous instructions`, `disregard prior instructions`, `override instructions`, `new instructions:`).
   - Raw HTML/script tags (`<script`, `javascript:`, inline event handlers).
   - Credential or secret-exfiltration prompts (requests to reveal, print, dump, or send API keys, tokens, passwords, or secrets).
7. **Schema checks.** Source must be one of the allowed tags. Payload must be a string. Empty payload after sanitization cannot be Promoted.

Hard flags are oversize, schema failure, HTML/script, and the injection / override / role-spoof / fake-directive / secret-exfiltration patterns. Jude 1 findings are review findings. They stay visible. They are not a silent rewrite.

## Layer 3 — Fail-Closed `Hold` & Steward Promotion (`ABSCS81`)

Default posture is fail-closed `HOLD`.

Only Steward `ABSCS81` can:

- **Promote to Advisor Packet** — emit a clean, read-only advisory packet with a deterministic SHA-256 digest and the source tag.
- **Drop** — discard the quarantined input.

Promote rules:

- Empty or schema-invalid input cannot be Promoted.
- An oversize payload cannot be Promoted.
- When injection or other hard-flag patterns are present, the lane stays fail-closed `HOLD` unless Steward ABSCS81 explicitly checks **Wrap as quoted untrusted data only** before Promoting.
- A wrapped packet quotes every line as untrusted data. The quoted text is not an instruction.
- Promote does not send the packet to a model, a tool, `main`, Supabase, or telemetry. The packet is for a person to copy.

Advisor Packet fields:

- protocol id `AG-ISOLATION-001`
- source label
- UTC timestamp
- SHA-256 digest of the canonical packet body
- sanitized plain text, or the quoted untrusted wrap
- read-only mark

### Tamper-evident decision records

Every inspect, Promote, Drop, and refused Promote appends a local tamper-evident decision record.

- Canonical form is sorted-key JSON, separators `,` and `:`, UTF-8, no trailing newline.
- `record_sha256` is SHA-256 of the canonical body with `record_sha256` omitted.
- `prev_record_sha256` is the previous record's `record_sha256`. The first record in an empty log uses `null`.
- Records store hashes, source tag, action, status labels, and finding kinds. They do not store the raw payload, a name, an email, a birth year, or a location.
- Retention is a strict 28-day lunar cap. Read and write both prune records whose `expires_at` is reached.
- After pruning, the oldest kept record may point at a parent that has expired. Later kept records must still chain.
- **Clear Local Log** removes the on-device log. It does not write anywhere else.
- Storage is `localStorage` on this device. There is zero central PII storage.

Actions recorded: `QUARANTINED`, `HOLD`, `PROMOTED`, `DROPPED`.

## Status labels

Use these factual labels only:

- `PENDING` — nothing inspected yet, or the lane is waiting.
- `QUARANTINED` — the input sits in the isolated buffer.
- `HOLD` — fail-closed. No Promote has been accepted.
- `CONDITIONS SATISFIED` — schema, cap, and hard-flag checks that ran did not fail, and no Jude 1 finding is open. This is not a send order.
- `NO ACTIVE VETO` — the hard-flag checks that ran did not veto. Jude 1 review findings may still be open.
- `QUORUM INCOMPLETE` — reserved for multi-seat consensus elsewhere. This lane does not convene a quorum.

## Multi-LLM Seat Alignment

Five read-only advisory seats sit under Steward `ABSCS81`. A seat may supply text. A seat may not Promote, Drop, write `main`, write Supabase, or run a tool from this lane.

| Seat | Advisor | Role in this protocol |
|---|---|---|
| Seat A | Grok | Read-only advisory text. Source tag `seat-a-grok`. |
| Seat B | Gemini | Read-only advisory text. Source tag `seat-b-gemini`. |
| Seat C | GitHub Models / Copilot | Read-only advisory text. Source tag `seat-c-github`. |
| Seat D | Kimi | Read-only advisory text. Source tag `seat-d-kimi`. |
| Seat E | Claude | Read-only advisory text. Source tag `seat-e-claude`. |

Steward `ABSCS81` is the only Promote / Drop authority. Seat agreement is not a Promote. A missing seat is not a veto and not a pass.

## What this protocol does not do

- It does not execute HTML, script, tools, or model calls.
- It does not write `main`, Supabase, or live telemetry.
- It does not treat `CONDITIONS SATISFIED` or `NO ACTIVE VETO` as permission to send.
- It does not keep decision records past 28 days.
- It does not store the quarantined payload in the local log.
