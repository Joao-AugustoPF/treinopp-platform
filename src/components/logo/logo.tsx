import type { LinkProps } from '@mui/material/Link';

import { forwardRef } from 'react';
import { mergeClasses } from 'minimal-shared/utils';

import Link from '@mui/material/Link';
import { styled } from '@mui/material/styles';

import { RouterLink } from 'src/routes/components';

import { CONFIG } from 'src/global-config';

import { logoClasses } from './classes';

export type LogoProps = LinkProps & {
  isSingle?: boolean;
  disabled?: boolean;
};

export const Logo = forwardRef<HTMLAnchorElement, LogoProps>((props, ref) => {
  const { className, href = '/', isSingle = true, disabled, sx, ...other } = props;

  return (
    <LogoRoot
      ref={ref}
      component={RouterLink}
      href={href}
      aria-label="TreinOPP, início"
      underline="none"
      className={mergeClasses([logoClasses.root, className])}
      sx={[
        () => ({
          width: isSingle ? 40 : 'auto',
          height: 40,
          ...(disabled && { pointerEvents: 'none' }),
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...other}
    >
      <img alt="" src={`${CONFIG.assetsDir}/logo/treinopp.svg`} width="40" height="40" />
      {!isSingle && (
        <Wordmark>
          Trein<span>OPP</span>
        </Wordmark>
      )}
    </LogoRoot>
  );
});

const LogoRoot = styled(Link)(() => ({
  flexShrink: 0,
  alignItems: 'center',
  gap: 9,
  display: 'inline-flex',
  verticalAlign: 'middle',
}));

const Wordmark = styled('span')(({ theme }) => ({
  color: `var(--layout-nav-text-primary-color, ${theme.vars.palette.text.primary})`,
  fontFamily: theme.typography.fontFamily,
  fontSize: 27,
  fontWeight: 800,
  lineHeight: 1.15,
  letterSpacing: '-1.15px',
  transform: 'skewX(-7deg)',
  whiteSpace: 'nowrap',
  '& > span': { color: '#0090f5' },
}));
