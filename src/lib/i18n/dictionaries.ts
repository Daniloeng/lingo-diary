export const LOCALES = ["pt", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "pt";

const pt = {
  appName: "Lingo Diary",
  langSwitch: "EN",
  langAria: "Mudar idioma do app para inglês",
  themeAriaToDark: "Mudar para tema escuro",
  themeAriaToLight: "Mudar para tema claro",

  // Login
  loginTitle: "Estude inglês um pouco todos os dias",
  loginSub: "Diário, leituras, listening e conversa com IA, sempre no seu nível.",
  name: "Nome",
  email: "E-mail",
  password: "Senha",
  signIn: "Entrar",
  signUp: "Criar conta",
  google: "Continuar com Google",
  noAccount: "Ainda não tem conta?",
  haveAccount: "Já tem conta?",
  or: "ou",
  working: "Aguarde…",
  checkEmail: "Enviamos um link de confirmação para o seu e-mail. Abra-o para ativar a conta.",
  authError: "Não foi possível entrar. Confira o e-mail e a senha.",
  callbackError: "O link de acesso expirou ou é inválido. Tente entrar de novo.",
  passwordHint: "Mínimo de 6 caracteres",

  // Shell
  back: "Voltar",
  profile: "Perfil",
  navAria: "Navegação principal",
  hello: (name: string) => (name ? `Olá, ${name}` : "Olá!"),
  home: "Início",
  diary: "Diário",
  diarySub: "Escreva ou fale sobre o seu dia",
  read: "Leituras",
  readSub: "Textos, artigos e livros por nível",
  listen: "Listening",
  listenSub: "Ouça e diga o que entendeu",
  talk: "Conversa",
  talkSub: "Converse com a IA sobre um tema",

  // Home
  levelLabel: "Nível",
  yourLevel: "Seu nível",
  noLevel: "Escolha seu nível",
  changeLevel: "Trocar nível",
  streakLabel: "Sequência",
  todayGoal: "Meta de hoje",
  soonShort: "Em breve",
  practice: "Praticar",
  soon: "Em breve",
  pickLevelTitle: "Comece escolhendo o seu nível",
  pickLevelSub: "Assim os textos, áudios e conversas ficam na medida certa.",
  pickLevelCta: "Escolher",

  // Coming soon
  comingTitle: "Estamos preparando esta parte",
  comingPhase2: "Chega na próxima etapa do app, junto com o vocabulário pessoal.",
  comingPhase3: "Chega na etapa 3 do app, com áudios por nível e correção pela IA.",
  backHome: "Voltar ao início",

  // Profile
  uiLang: "Idioma do app",
  themeLabel: "Tema",
  light: "Claro",
  dark: "Escuro",
  studyLevel: "Nível de estudo",
  levelHelp: "A1 e A2 básico · B1 e B2 intermediário · C1 e C2 avançado",
  placementSoon: "Teste de nivelamento: em breve",
  displayName: "Como quer ser chamado",
  save: "Salvar",
  saved: "Salvo",
  saveError: "Não foi possível salvar. Tente de novo.",
  sync: "Progresso sincronizado entre celular e computador",
  logout: "Sair",
  installTitle: "Instalar no celular",
  installSub: "No Android (Chrome): menu ⋮ > Instalar app. No iPhone (Safari): Compartilhar > Adicionar à Tela de Início.",
  installButton: "Instalar app",

  // Setup / offline
  setupTitle: "Falta configurar o Supabase",
  setupSub: "Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no arquivo .env.local (ou nas variáveis de ambiente da Vercel) e reinicie o app.",
  offlineTitle: "Você está sem internet",
  offlineSub: "Conecte-se para continuar estudando.",
  tryAgain: "Tentar de novo",
};

export type Dictionary = typeof pt;

const en: Dictionary = {
  appName: "Lingo Diary",
  langSwitch: "PT",
  langAria: "Switch app language to Portuguese",
  themeAriaToDark: "Switch to dark theme",
  themeAriaToLight: "Switch to light theme",

  loginTitle: "Study English a little every day",
  loginSub: "Journal, reading, listening and AI conversation, always at your level.",
  name: "Name",
  email: "Email",
  password: "Password",
  signIn: "Sign in",
  signUp: "Sign up",
  google: "Continue with Google",
  noAccount: "No account yet?",
  haveAccount: "Already have an account?",
  or: "or",
  working: "Please wait…",
  checkEmail: "We sent a confirmation link to your email. Open it to activate your account.",
  authError: "Could not sign in. Check your email and password.",
  callbackError: "The sign-in link has expired or is invalid. Please try again.",
  passwordHint: "At least 6 characters",

  back: "Back",
  profile: "Profile",
  navAria: "Main navigation",
  hello: (name: string) => (name ? `Hi, ${name}` : "Hi!"),
  home: "Home",
  diary: "Journal",
  diarySub: "Write or talk about your day",
  read: "Reading",
  readSub: "Texts, articles and books by level",
  listen: "Listening",
  listenSub: "Listen and say what you understood",
  talk: "Conversation",
  talkSub: "Chat with the AI about a topic",

  levelLabel: "Level",
  yourLevel: "Your level",
  noLevel: "Pick your level",
  changeLevel: "Change level",
  streakLabel: "Streak",
  todayGoal: "Today’s goal",
  soonShort: "Soon",
  practice: "Practice",
  soon: "Coming soon",
  pickLevelTitle: "Start by choosing your level",
  pickLevelSub: "This keeps texts, audio and conversations at the right difficulty.",
  pickLevelCta: "Choose",

  comingTitle: "We are building this part",
  comingPhase2: "It arrives in the next stage of the app, together with your personal vocabulary.",
  comingPhase3: "It arrives in stage 3 of the app, with audio by level and AI feedback.",
  backHome: "Back to home",

  uiLang: "App language",
  themeLabel: "Theme",
  light: "Light",
  dark: "Dark",
  studyLevel: "Study level",
  levelHelp: "A1 and A2 basic · B1 and B2 intermediate · C1 and C2 advanced",
  placementSoon: "Placement test: coming soon",
  displayName: "What should we call you",
  save: "Save",
  saved: "Saved",
  saveError: "Could not save. Please try again.",
  sync: "Progress synced between phone and computer",
  logout: "Sign out",
  installTitle: "Install on your phone",
  installSub: "On Android (Chrome): menu ⋮ > Install app. On iPhone (Safari): Share > Add to Home Screen.",
  installButton: "Install app",

  setupTitle: "Supabase is not configured yet",
  setupSub: "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local (or in Vercel environment variables) and restart the app.",
  offlineTitle: "You are offline",
  offlineSub: "Connect to keep studying.",
  tryAgain: "Try again",
};

const dictionaries: Record<Locale, Dictionary> = { pt, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}
