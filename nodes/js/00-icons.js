const icon=d=>`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON={
  play:icon('<path d="M5 3.2v9.6L12.6 8z" fill="currentColor"/>'), pause:icon('<path d="M5.4 3.5v9M10.6 3.5v9" stroke-width="2.2"/>'),
  undo:icon('<path d="M3 6.5h6.5a3.5 3.5 0 0 1 0 7H6M3 6.5 6 3.5M3 6.5l3 3"/>'), redo:icon('<path d="M13 6.5H6.5a3.5 3.5 0 0 0 0 7H10M13 6.5l-3-3M13 6.5l-3 3"/>'),
  tidy:icon('<rect x="2" y="3" width="4" height="4" rx="1"/><rect x="2" y="9.5" width="4" height="4" rx="1"/><rect x="10" y="6.2" width="4" height="4" rx="1"/><path d="M6 5h2v3.2h2M6 11.5h2V8.2"/>'),
  fit:icon('<path d="M2.5 6V3.5a1 1 0 0 1 1-1H6M10 2.5h2.5a1 1 0 0 1 1 1V6M13.5 10v2.5a1 1 0 0 1-1 1H10M6 13.5H3.5a1 1 0 0 1-1-1V10"/>'),
  panel:icon('<rect x="2" y="3" width="12" height="10" rx="2"/><path d="M10 3v10"/>'),
  dice:icon('<path d="M2 4.5h2.2c3.6 0 3.6 7 7.2 7H14M2 11.5h2.2c1.3 0 2.1-.9 2.7-2M9 6.4c.6-1.1 1.3-1.9 2.4-1.9H14M12.3 2.8 14 4.5l-1.7 1.7M12.3 9.8l1.7 1.7-1.7 1.7"/>'),
  drop:icon('<path d="M9.2 4.2 11 2.4a1.8 1.8 0 0 1 2.6 2.6l-1.8 1.8M8 3l5 5M10.6 5.8 5 11.4l-2.6 2.2 2.2-2.6 5.6-5.6"/>'),
  hint:icon('<rect x="1.8" y="5" width="5" height="6" rx="1.4" fill="currentColor"/><path d="M6.8 8h2.4"/><rect x="9.2" y="5" width="5" height="6" rx="1.4" stroke-dasharray="1.6 1.7"/>'),
  back:icon('<path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.6v2.6h2.6"/>')
};
