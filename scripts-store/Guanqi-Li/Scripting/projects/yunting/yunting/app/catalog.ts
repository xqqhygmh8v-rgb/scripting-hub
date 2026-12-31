// App-layer facade for online catalog + account flows. Pages request data
// and login actions through here; class/netease/* stays the service layer.

export { neteaseAPI } from "../class/netease/api"
export {
  loginWithWebView,
  logout,
  promptReloginIfNeeded,
  refreshProfile,
  saveCookieManually,
  validateLoginSession,
} from "../class/netease/auth"
