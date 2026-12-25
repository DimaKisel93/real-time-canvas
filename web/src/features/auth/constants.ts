export const AUTH_VIEWS = {
  LOGIN: 'login',
  REGISTER: 'register',
} as const;

export type AuthView = typeof AUTH_VIEWS[keyof typeof AUTH_VIEWS];

export const AUTH_VIEW_LABELS = {
  login: 'Need an account? Register',
  register: 'Already have an account? Login',
} as const;
