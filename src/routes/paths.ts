export const paths = {
  auth: {
    jwt: {
      signIn: '/auth/jwt/sign-in/',
      signUp: '/auth/jwt/sign-up/',
      resetPassword: '/auth/jwt/reset-password/',
    },
  },
  account: { root: '/account' },
  academia: { list: '/academia/list/' },
  aluno: { list: '/aluno/list/', details: (id: string) => '/aluno/' + id + '/' },
  treino: { list: '/treino/list/', details: (id: string) => '/treino/' + id + '/' },
  dashboard: { root: '/' },
} as const;
