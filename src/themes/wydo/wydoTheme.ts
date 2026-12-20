import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * WYDO theme: Astryx Neutral with the WYDO palette laid on top, kept minimal.
 * Source: Notion "Brand Design Language and Colour Palette".
 *
 * Minimal by design (Verdy, 2026-12-20): everyday highlights (selected tabs,
 * primary buttons, checkboxes, progress) are Ink black. WYDO Purple is kept
 * for the few important moments only, through --color-brand, so it covers
 * well under a tenth of any screen. Two signal colours (Rose Red, Success
 * Green). Everything else comes from Neutral.
 * Each value is a [light, dark] pair.
 */
// Important highlight only: WYDO Purple (Light Purple on dark). These are
// WYDO's own tokens, not Astryx ones, so they sit outside the typed list.
const brand: Record<string, [string, string]> = {
  '--color-brand': ['#351ECA', '#7560F0'],
  '--color-brand-muted': ['#351ECA14', '#7560F026'],
  '--color-on-brand': ['#FFFFFF', '#FFFFFF'],
};

export const wydoTheme = defineTheme({
  name: 'wydo',
  extends: neutralTheme,
  typography: {
    body: {family: 'Inter Variable', fallbacks: '-apple-system, system-ui, sans-serif'},
    heading: {family: 'Inter Variable', fallbacks: '-apple-system, system-ui, sans-serif'},
  },
  tokens: {
    // Everyday highlight: Ink black (Moon White on dark).
    '--color-accent': ['#0E0A24', '#F4F3FA'],
    '--color-accent-muted': ['#0E0A240F', '#F4F3FA1F'],
    '--color-text-accent': ['#0E0A24', '#F4F3FA'],
    '--color-icon-accent': ['#0E0A24', '#F4F3FA'],
    '--color-on-accent': ['#FFFFFF', '#070418'],

    ...brand,

    // Text: Ink, Body Text, Muted; Moon White and Mist on dark.
    '--color-text-primary': ['#0E0A24', '#F4F3FA'],
    '--color-text-secondary': ['#3A3654', '#D6D2EE'],
    '--color-icon-primary': ['#0E0A24', '#F4F3FA'],

    // Backgrounds: Off White page, white surfaces; flat Night Indigo on dark.
    '--color-background-body': ['#FAFAFA', '#070418'],
    '--color-background-muted': ['#F4F4F6', '#0E0A24'],
    '--color-background-surface': ['#FFFFFF', '#0E0A24'],
    '--color-background-card': ['#FFFFFF', '#0E0A24'],
    '--color-background-popover': ['#FFFFFF', '#0E0A24'],

    // Borders: Divider.
    '--color-border-emphasized': ['#C9C6DA', '#3A3654'],
    '--color-border-control': ['#C9C6DA', '#3A3654'],

    // Signals: only Rose Red and Success Green. Solid icons, stronger text and
    // a coloured edge so they stand out against the quiet neutrals.
    '--color-error': ['#E5484D', '#E5484D'],
    '--color-error-muted': ['#FDE8E9', '#E5484D33'],
    '--color-text-error': ['#A5202A', '#FF8A8E'],
    '--color-on-error-muted': ['#A5202A', '#FF8A8E'],
    '--color-icon-error': ['#E5484D', '#FF8A8E'],
    '--color-border-error': ['#E5484D', '#E5484D'],
    '--color-success': ['#1ABA8C', '#1ABA8C'],
    '--color-success-muted': ['#DCF5EC', '#1ABA8C33'],
    '--color-text-success': ['#0B6E51', '#5FD9B4'],
    '--color-on-success-muted': ['#0B6E51', '#5FD9B4'],
    '--color-icon-success': ['#1ABA8C', '#5FD9B4'],
    '--color-border-success': ['#1ABA8C', '#1ABA8C'],
  },
  components: {
    banner: {
      'status:success': {boxShadow: 'inset 0 0 0 1px var(--color-border-success)'},
      'status:error': {boxShadow: 'inset 0 0 0 1px var(--color-border-error)'},
    },
  },
});
