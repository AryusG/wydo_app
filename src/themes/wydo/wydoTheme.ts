import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/**
 * WYDO theme: Astryx Neutral with the WYDO palette laid on top, kept minimal.
 * Source: Notion "Brand Design Language and Colour Palette".
 *
 * One accent (WYDO Purple), brand text and background neutrals, and only two
 * signal colours (Rose Red, Success Green). Everything else comes from Neutral.
 * Each value is a [light, dark] pair.
 */
export const wydoTheme = defineTheme({
  name: 'wydo',
  extends: neutralTheme,
  typography: {
    body: {family: 'Inter Variable', fallbacks: '-apple-system, system-ui, sans-serif'},
    heading: {family: 'Inter Variable', fallbacks: '-apple-system, system-ui, sans-serif'},
  },
  tokens: {
    // Accent: WYDO Purple in light mode, Light Purple on dark.
    '--color-accent': ['#351ECA', '#7560F0'],
    '--color-accent-muted': ['#351ECA14', '#7560F026'],
    '--color-text-accent': ['#351ECA', '#B7AAF8'],
    '--color-icon-accent': ['#351ECA', '#B7AAF8'],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],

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

    // Signals: only Rose Red and Success Green.
    '--color-error': ['#E5484D', '#E5484D'],
    '--color-error-muted': ['#FDE8E9', '#E5484D3D'],
    '--color-text-error': ['#A5202A', '#FDE8E9'],
    '--color-success': ['#1ABA8C', '#1ABA8C'],
    '--color-success-muted': ['#DCF5EC', '#1ABA8C3D'],
    '--color-text-success': ['#0B6E51', '#DCF5EC'],
  },
});
