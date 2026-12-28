/**
 * On a Mac, installed Chrome copies itself at every start, and a start that finds
 * the copy unfinished crashes. The last name turns that off. The others are what
 * Playwright 1.62 passes itself, which a second `--disable-features` would drop.
 */
const NO_CLONE = `--disable-features=${[
  'AvoidUnnecessaryBeforeUnloadCheckSync', 'BoundaryEventDispatchTracksNodeRemoval', 'DestroyProfileOnBrowserClose',
  'DialMediaRouteProvider', 'GlobalMediaControls', 'HttpsUpgrades',
  'LensOverlay', 'MediaRouter', 'PaintHolding',
  'ThirdPartyStoragePartitioning', 'BlockOriginHeaderModificationOnRedirect', 'Translate',
  'AutoDeElevate', 'OptimizationHints', 'msForceBrowserSignIn',
  'msEdgeUpdateLaunchServicesPreferredVersion', 'MacAppCodeSignClone',
].join(',')}`

/** Extra arguments for `chromium.launch` when it starts an installed browser (`channel`). */
export const installedChromeArgs = (channel) => (channel && process.platform === 'darwin' ? [NO_CLONE] : [])
