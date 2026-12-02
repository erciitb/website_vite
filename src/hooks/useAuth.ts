import Cookies from 'js-cookie'

export interface SSOUser {
  name: string
  roll: string
  department: string
  degree: string
  passing_year: number
}

/*
  DUMMY ACCOUNT for local testing.
  While running `npm run dev`, every page that uses useAuth() is logged in as
  this user instead of going through ITC SSO. It only works in dev mode:
  `import.meta.env.DEV` is false in a production build, so this can never
  reach the live site. Set USE_DUMMY_ACCOUNT to false to test the real SSO locally.
*/
const USE_DUMMY_ACCOUNT = true

const DUMMY_USER: SSOUser = {
  name: 'Test User',
  roll: '25B2254',
  department: 'Test Department',
  degree: 'B.Tech',
  passing_year: 2029,
}

export function useAuth(): { user: SSOUser | null; isLoggedIn: boolean } {
  if (import.meta.env.DEV && USE_DUMMY_ACCOUNT) {
    return { user: DUMMY_USER, isLoggedIn: true }
  }

  const raw = Cookies.get('sso_user')
  if (!raw) return { user: null, isLoggedIn: false }
  try {
    return { user: JSON.parse(raw), isLoggedIn: true }
  } catch {
    return { user: null, isLoggedIn: false }
  }
}

export function logout() {
  Cookies.remove('sso_user')
  window.location.href = '/'
}