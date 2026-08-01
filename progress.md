# atbots-german — Progress

SvelteKit desktop-first app with a singular (wizard-style) flow.

## Commands

| Command         | Purpose                         |
| --------------- | ------------------------------- |
| `npm run dev`   | Dev server (`vite dev`)         |
| `npm run check` | svelte-check (types)            |
| `npm run lint`  | prettier --check + eslint       |
| `npm run build` | Production build (`vite build`) |

## Project setup — DONE

- Scaffolded with `npx sv create .` (template: `minimal`, TypeScript, prettier, eslint).
- Node v22.22.3 / npm 10.9.8.
- Svelte 5 (`^5.56.1`), SvelteKit (`^2.63.0`), Vite (`^8.0.16`).
- Default `@sveltejs/adapter-auto` for now; revisit adapter when deciding desktop packaging.

## App shell (desktop layout) — DONE

Layout built for desktop-first use (header + sidebar + content + floating CTA):

- `src/app.css` — global reset + design tokens (colors, header/sidebar sizes, radii, shadows).
- `src/lib/flow.svelte.ts` — singular-flow state: `steps`, `activeStep`, `sidebarOpen` + actions (`setStep`, `next`, `prev`, `toggleSidebar`).
- `src/lib/components/Header.svelte` — consistent top bar: menu toggle, logo/wordmark, status chip, settings, avatar.
- `src/lib/components/Sidebar.svelte` — left rail listing flow steps (numbered badges, active highlight); collapses on desktop, off-canvas below 900px.
- `src/lib/components/CTAButton.svelte` — floating bottom-right pill: "Weiter"/"Fertig" + previous ghost button, wired to flow store.
- `src/routes/+layout.svelte` — app shell (100vh column: header / shell / content scroll).
- `src/routes/+page.svelte` — placeholder page reflecting the active step.

## HyperUI / Tailwind migration — DONE

- Added **Tailwind CSS v4** (`tailwindcss`, `@tailwindcss/vite`); registered the Vite plugin in `vite.config.ts`.
- `src/app.css` — now a Tailwind entry: `@import 'tailwindcss'`, `@theme` design tokens (`--color-*` → `bg-surface`, `text-ink`, etc.), base layer for body, scrollbar utilities.
- Rebuilt `Header`, `Sidebar`, `CTAButton`, `+layout`, `+page` using **HyperUI-style** copy-paste Tailwind components (rounded-lg cards, badge nav, ping status dot, gradient pill CTA with glow shadow).
- HyperUI has no package — it's a copy-paste component library (tailwindcss v4).
- Fixed Svelte 5 SSR rule: module-level `$state` must not be reassigned → refactored `flow.svelte.ts` to an exported mutable object (`flow.activeStep`, `flow.sidebarOpen`).
- Svelte parser: no class directives containing `/` (e.g. `bg-accent/15`) — use computed `class={...}` strings instead.
- Checks pass: `npm run check`, `npm run lint`. Dev server verified serving compiled Tailwind CSS (HTTP 200).

## Redesign — Premium Utilitarian Minimalism / Editorial UI — DONE

Applied the `minimalist-ui` skill (warm monochrome + editorial typography):

- **Typography**: system SF Pro/Helvetica stack for UI, `Newsreader` (Google Fonts) serif for hero headings (tight tracking, `leading-[1.08]`), `Geist Mono` for meta/badges/keystrokes. No Inter.
- **Palette**: canvas `#FBFBFA`, cards `#FFFFFF`, borders `1px #EAEAEA`, ink `#2F3437`/`#111111`, muted `#787774`, spot pastels (blue/yellow/green) for chips only.
- **Components**: light header with pastel "bereit" pill + sliders icon; numbered mono-step sidebar; solid `#111111` CTA (`rounded-md`, no shadow, hover `#333333`, `active:scale-[0.98]`); bento card grid with 1px borders; `<kbd>` shortcuts; subtle ambient radial-light layer behind content.
- **Motion**: new `Reveal.svelte` — IntersectionObserver scroll entry (`translateY(12px)` → visible, 600ms `cubic-bezier(0.16,1,0.3,1)`), staggered via `index * 80ms`. Built with Svelte 5 `{@attach}` API.
- **Content**: realistic German copy (no lorem ipsum), step hints Germanized (`Einführung / Konversation / Auswertung`).
- Banned elements removed: gradients, glow shadows, pill buttons, blue/purple accent scheme, feather icons.
- Checks pass; server verified HTTP 200 with fonts + tokens compiled.

## Auth flow & student tokens (UI only) — DONE

Restructured from a single page into a real flow (login logic still mocked):

- `src/lib/app.svelte.ts` — new store: `master`, `students` (4 mock students, 1000 tokens each via `TOKEN_LIMIT`), `session` (active `studentId`), `findStudent()`, login/logout helpers.
- Routes:
  - `/` — **Master login** (Lehrer-Portal): editorial centered card, `ab` monogram brand, username/password → redirects to `/portal`.
  - `/portal` — after master login: **student login** (left: select student + password + token readout) + **advertisement space** (right: "atbots german institute" ad panel with faux-window chrome + ad placeholder).
  - `/dashboard` — **student dashboard** behind the app shell (header + sidebar + CTA): greeting, token card with usage bar, current step card, disabled "Neues Gespräch" CTA (AI logic later).
- Layout split: root `+layout.svelte` is chrome-free (ambient bg only); `dashboard/+layout.svelte` owns the header/sidebar/CTA shell. Header now shows token pill, student initials + name, and Abmelden.
- `app.css` gained shared component classes: `.field`, `.field--select`, `.label`, `.btn-primary`, `.btn-ghost`, `.chip`.
- Svelte rules handled: module `$derived` cannot be exported (compute locally in components); `goto()` must use `resolve()` from `$app/paths` (new eslint rule).
- Checks pass; `/`, `/portal`, `/dashboard` all HTTP 200.

## German levels + tap-to-talk (mocked) — DONE

- `app.svelte.ts` — added CEFR levels: `LEVELS` (`A1`–`C2`), `LEVEL_LABELS`, `Student.level`. Students seeded at varied levels (Anna A1 … Mia B2).
- `src/lib/talk.svelte.ts` — mock conversation store: `talk` (active/thinking/finished/exhausted/exchange/messages), level-appropriate script pairs (3 per level), `tapToTalk()` simulating listen → user utterance → AI reply, deducting `COST_PER_EXCHANGE` (10) tokens.
- `dashboard/+page.svelte` — big clean circular tap-to-talk mic (192px `#111111`, ping ring, mono status), live transcript, "Tap to continue" hint.

## UX overhaul — two personas, wizard chrome removed — DONE

Decision (UX review): students log in themselves; teacher = enrollment/management only; wizard sidebar/CTA/step cards deleted; mocked Result panel added.

- **Deleted**: `flow.svelte.ts`, `components/Sidebar.svelte`, `components/CTAButton.svelte`, `routes/portal/`.
- `app.svelte.ts` — students now carry a 4-digit `code`; added `findStudentByCode()`, `loginStudentByCode()`, `generateCode()`, `topUp(id, 500)`, `removeStudent(id)`; `enrollStudent()` returns the generated code.
- `talk.svelte.ts` — session lifecycle: after the 3 scripted exchanges → `talk.finished`; `feedbackForLevel(level)` mocked stats (accuracy/words/tip); `practiceAgain()` resets.
- **Routes**:
  - `/` — editorial landing, two big entry cards: Teacher → `/teacher`, Student → `/student` (smart-redirects if already in a session).
  - `/teacher` — teacher sign-in (mock, "(demo)" hint) → `/admin`.
  - `/admin` — master console: roster (name · code · level · tokens + usage bar · +500 / Open-as-student / Remove), enroll form (name, level, tokens → shows generated code), ad slot.
  - `/student` — student code entry (4-digit, error on miss) → `/dashboard`.
  - `/dashboard` — focused practice view: header (level chip), mic + status + "Tap to continue", auto-scrolling transcript, **Result panel** on finish (accuracy / words / level stats + coach tip + Practice again). Tokens only in the header pill now.
- `Header.svelte` — dropped sidebar toggle + dead settings button; token locale fixed `de-DE` → `en-US`.
- Checks + lint pass; `/`, `/teacher`, `/student`, `/admin`, `/dashboard` all HTTP 200.

## Next

- [ ] Decide desktop packaging (adapter / Tauri / Electron).
- [ ] Real AI / speech: Web Speech API for actual listening, LLM for replies.
- [ ] Styling pass / theming (light mode, fonts).
