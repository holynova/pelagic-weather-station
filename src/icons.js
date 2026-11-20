const glyphs = {
  brand:
    '<path d="M2 15c4 0 5-8 10-8 4 0 4 5 9 3M2 19c4 0 5-8 10-8 4 0 4 5 9 3M3 22c4 0 5-7 10-7 3 0 4 3 8 2"/><circle cx="18" cy="5" r="2" fill="currentColor" stroke="none"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4zM16 9l6 6m0-6-6 6"/>',
  sound: '<path d="M11 5 6 9H3v6h3l5 4zM15 8q5 4 0 8m3-11q8 7 0 14"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  shrink: '<path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/>',
  wind: '<path d="M2 8h11c5 0 5-6 1-6M2 12h17c4 0 4 5 0 5M4 16h6c4 0 4 5 0 5"/>',
  wave: '<path d="M2 9q3 3 6 0t6 0 7 0M2 14q3 3 6 0t6 0 7 0M2 19q3 3 6 0t6 0 7 0"/>',
  temp: '<path d="M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0zM12 8v9"/><circle cx="12" cy="18" r="1.5"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-25 12 12)"/><circle cx="12" cy="12" r="2"/>',
  sliders:
    '<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  play: '<path d="m6 3 14 9-14 9z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7 4v16m10-16v16" stroke-width="4"/>',
};
export function icon(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    glyphs[k] +
    '</svg>'
  );
}
