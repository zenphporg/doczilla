const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

export type Color = keyof typeof colors;

const logWithColor = (message: string, color?: Color) => {
  console.log(`${(color && colors[color]) || colors.reset}${message}${colors.reset}\n`);
};

/** Catch bindings are `unknown` under strict; every task needs the message off one. */
const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export { logWithColor, errorMessage };
