# BizMoney interface

The dashboard and editor are task-focused surfaces. Their job is to make spend,
renewal decisions, and service editing clear without adding visual noise.

- Light green-gray canvas `#f5f7f6`, white surfaces, dark green ink `#1f3430`.
- One action accent: deep teal `#176354`. Category colors occupy small dots
  and the initial fallback for missing logos. Status colors carry text labels.
- Locally bundled Manrope Variable. Tabular figures for costs. Dashboard total
  48px desktop / 44px mobile; headings 30px / 27px; small supporting labels.
- Simple top navigation; a constrained 1328px canvas; equal service cards in
  three, two, or one columns. No charts or reports that have not been implemented.
- One border per card, 12px corners, no gradients, no decorative shadows.
- Editor sections align their heading and two-column fields; collapse to one
  column on phones. Inputs use 16px text on phones to avoid browser zoom.
- Native selects, checkboxes, date inputs, visible focus, text errors, descriptive
  labels, and explicit delete confirmation. Reordering works without dragging.
- Motion is limited to 160–180ms feedback; reduced-motion removes it.
- Demo mode is identified above the app and persists only public sample data in
  localStorage. The private database and demo never share writes.
