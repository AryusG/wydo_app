import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * WYDO theme: Astryx Neutral with the WYDO palette laid on top, kept minimal.
 * Source: Notion "Brand Design Language and Colour Palette".
 *
 * Minimal by design. Everyday highlights (selected tabs, primary buttons,
 * checkboxes, progress) use the accent, WYDO Purple. --color-brand is the
 * same purple, for the map's important moments. Two signal colours (Rose Red, Success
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
    // Accent: WYDO Purple in light mode, Light Purple on dark (Verdy put the
    // purple highlights back on 2026-12-20, after trying black).
    '--color-accent': ['#351ECA', '#7560F0'],
    '--color-accent-muted': ['#351ECA14', '#7560F026'],
    '--color-text-accent': ['#351ECA', '#B7AAF8'],
    '--color-icon-accent': ['#351ECA', '#B7AAF8'],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],

    ...brand,

    // Text: Ink, Body Text, Muted; Moon White and Mist on dark.
    '--color-text-primary': ['#0E0A24', '#F4F3FA'],
    '--color-text-secondary': ['#3A3654', '#D6D2EE'],
    '--color-icon-primary': ['#0E0A24', '#F4F3FA'],

    // Backgrounds: Off White page, white surfaces; flat Night Indigo on dark.
    '--color-background-body': ['#FAFAFA', '#070418'],
    '--color-background-muted': ['#F2F0FD', '#0E0A24'],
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
