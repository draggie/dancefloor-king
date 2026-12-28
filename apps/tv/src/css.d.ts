import 'react';

declare module 'react' {
  interface CSSProperties {
    /** Custom properties used by the styles. */
    [name: `--${string}`]: string | number | undefined;
  }
}
