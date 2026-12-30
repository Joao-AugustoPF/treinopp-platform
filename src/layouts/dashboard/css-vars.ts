import type { SettingsState } from 'src/components/settings';
import type { Theme, CSSObject } from '@mui/material/styles';

import { varAlpha } from 'minimal-shared/utils';

export function dashboardLayoutVars(theme: Theme) {
  return {
    '--layout-transition-easing': 'linear',
    '--layout-transition-duration': '120ms',
    '--layout-nav-mini-width': '88px',
    '--layout-nav-vertical-width': '300px',
    '--layout-nav-horizontal-height': '64px',
    '--layout-dashboard-content-pt': theme.spacing(1),
    '--layout-dashboard-content-pb': theme.spacing(8),
    '--layout-dashboard-content-px': theme.spacing(5),
  };
}

export function dashboardNavColorVars(
  theme: Theme,
  navColor: SettingsState['navColor'] = 'integrate',
  navLayout: SettingsState['navLayout'] = 'vertical'
): Record<'layout' | 'section', CSSObject | undefined> {
  const {
    vars: { palette },
  } = theme;

  switch (navColor) {
    case 'integrate':
      return {
        layout: {
          '--layout-nav-bg': palette.background.default,
          '--layout-nav-horizontal-bg': varAlpha(palette.background.defaultChannel, 0.8),
          '--layout-nav-border-color': varAlpha(palette.grey['500Channel'], 0.12),
          '--layout-nav-text-primary-color': palette.text.primary,
          '--layout-nav-text-secondary-color': palette.text.secondary,
          '--layout-nav-text-disabled-color': palette.text.disabled,
          ...theme.applyStyles('dark', {
            '--layout-nav-border-color': varAlpha(palette.grey['500Channel'], 0.08),
            '--layout-nav-horizontal-bg': varAlpha(palette.background.defaultChannel, 0.96),
          }),
        },
        section: undefined,
      };
    case 'apparent':
      return {
        layout: {
          '--layout-nav-bg': '#f3f7fd',
          '--layout-nav-horizontal-bg': 'rgba(243, 247, 253, 0.96)',
          '--layout-nav-border-color': '#dfe8f4',
          '--layout-nav-text-primary-color': '#172b48',
          '--layout-nav-text-secondary-color': '#3b516c',
          '--layout-nav-text-disabled-color': '#60738e',
          ...theme.applyStyles('dark', {
            '--layout-nav-bg': '#1c2b40',
            '--layout-nav-horizontal-bg': 'rgba(28, 43, 64, 0.96)',
            '--layout-nav-border-color': '#30425b',
            '--layout-nav-text-primary-color': palette.common.white,
            '--layout-nav-text-secondary-color': '#c0cee2',
            '--layout-nav-text-disabled-color': '#9bacbf',
          }),
        },
        section: {
          '--nav-item-caption-color': 'var(--layout-nav-text-disabled-color)',
          '--nav-subheader-color': 'var(--layout-nav-text-disabled-color)',
          '--nav-subheader-hover-color': 'var(--layout-nav-text-primary-color)',
          '--nav-item-color': 'var(--layout-nav-text-secondary-color)',
          '--nav-item-root-active-color': '#1559bb',
          '--nav-item-root-active-bg': '#deebff',
          '--nav-item-root-active-hover-bg': '#d3e4fe',
          '--nav-item-root-open-color': 'var(--layout-nav-text-primary-color)',
          ...theme.applyStyles('dark', {
            '--nav-item-root-active-color-on-dark': '#a9d5ff',
            '--nav-item-root-active-bg': '#283f5d',
            '--nav-item-root-active-hover-bg': '#304e72',
          }),
          ...(navLayout === 'vertical' && {
            '--nav-item-sub-active-color': 'var(--layout-nav-text-primary-color)',
            '--nav-item-sub-open-color': 'var(--layout-nav-text-primary-color)',
          }),
        },
      };
    default:
      throw new Error(`Invalid color: ${navColor}`);
  }
}
