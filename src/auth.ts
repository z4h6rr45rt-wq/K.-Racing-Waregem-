import {
  createStandardPublicClientApplication,
  InteractionRequiredAuthError,
  type IPublicClientApplication,
  type AccountInfo,
} from '@azure/msal-browser'
import { config } from './config'

// Aanmelden met het Microsoft 365-account van de club (Microsoft Entra ID).
// MFA wordt door Microsoft afgedwongen (beveiligingsstandaarden of
// voorwaardelijke toegang in Entra), niet door de app.

export const SCOPES = ['User.Read', 'Sites.ReadWrite.All']

let pca: IPublicClientApplication | null = null

function redirectUri() {
  // De map waarin de app draait (GitHub Pages: /<repo>/)
  return window.location.origin + import.meta.env.BASE_URL
}

export async function startMicrosoft(): Promise<AccountInfo | null> {
  const app = await createStandardPublicClientApplication({
    auth: {
      clientId: config.clientId,
      // Enkel accounts van de eigen club (tenant), geen persoonlijke accounts
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
      redirectUri: redirectUri(),
      postLogoutRedirectUri: redirectUri(),
      // Antwoord in de querystring; de #-route blijft voor de app
      OIDCOptions: { responseMode: 'query' },
    },
    cache: { cacheLocation: 'sessionStorage' },
  })
  pca = app
  const res = await app.handleRedirectPromise()
  const account = res?.account ?? app.getAllAccounts()[0] ?? null
  if (account) app.setActiveAccount(account)
  return account
}

export async function aanmelden() {
  await pca!.loginRedirect({ scopes: SCOPES, prompt: 'select_account' })
}

export async function afmelden() {
  await pca!.logoutRedirect()
}

export async function token(): Promise<string> {
  const account = pca!.getActiveAccount()
  if (!account) throw new Error('Niet aangemeld')
  try {
    return (await pca!.acquireTokenSilent({ scopes: SCOPES, account })).accessToken
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) {
      await pca!.acquireTokenRedirect({ scopes: SCOPES, account })
    }
    throw e
  }
}
