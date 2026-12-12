export function sessionConfig(env?: NodeJS.ProcessEnv): {
  secret: string;
  secureCookie: boolean;
};
