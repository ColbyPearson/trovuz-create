// TROVUZ Create: the Windows app for TROVUZ Studio.
// It shows trovuz.com/create.html in its own window. The website opens it with
// trovuz-create://open?path=/create.html&ticket=... and the one-time ticket signs the app
// in as the same account (see /api/launch-ticket/redeem in server.py).
const { app, BrowserWindow, shell, session, Menu } = require("electron");
const path = require("path");

const SITE = "https://trovuz.com";
const PROTOCOL = "trovuz-create";
const STUDIO_PATH = "/create.html";
// The server only redeems sign-in tickets for requests carrying this tag.
const AGENT_TAG = "TROVUZCreate/" + app.getVersion();

let win = null;
let pendingUrl = findProtocolUrl(process.argv);

// Register trovuz-create:// links. Packaged builds register the installed exe;
// `npm start` registers electron.exe plus this folder so links work while developing.
if (process.defaultApp && process.argv.length >= 2) {
  app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
} else {
  app.setAsDefaultProtocolClient(PROTOCOL);
}

// One window only: a second launch (another link click) is handed to the running app.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const url = findProtocolUrl(argv);
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
      if (url) win.loadURL(startAddress(url));
    }
  });

  app.whenReady().then(() => {
    session.defaultSession.setUserAgent(session.defaultSession.getUserAgent() + " " + AGENT_TAG);
    Menu.setApplicationMenu(null);
    createWindow();
  });

  app.on("window-all-closed", () => app.quit());
}

function findProtocolUrl(argv) {
  return (argv || []).find((arg) => typeof arg === "string" && arg.toLowerCase().startsWith(PROTOCOL + "://")) || "";
}

// A path on trovuz.com, or null if the link tries to point anywhere else.
function safePath(value) {
  value = String(value || "");
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) return null;
  return value.slice(0, 500);
}

// Where to go for a trovuz-create:// link (or the Studio home when there is none).
function startAddress(link) {
  let target = STUDIO_PATH;
  let ticket = "";
  try {
    const url = new URL(link);
    target = safePath(url.searchParams.get("path")) || STUDIO_PATH;
    ticket = url.searchParams.get("ticket") || "";
  } catch (_) { /* No link or a malformed one: open the Studio. */ }
  if (!ticket) return SITE + target;
  return SITE + "/api/launch-ticket/redeem?ticket=" + encodeURIComponent(ticket) + "&next=" + encodeURIComponent(target);
}

function isSite(url) {
  try { return new URL(url).origin === SITE; } catch (_) { return false; }
}

// The app only shows the Studio and the pages needed to sign in. Everything else on
// trovuz.com (home, games, market, ...) opens in the normal browser instead.
const LOGIN_PATHS = new Set(["/", "/index", "/index.html", "/signup", "/signup.html"]);
const APP_PATHS = new Set([STUDIO_PATH, "/create", "/api/launch-ticket/redeem", ...LOGIN_PATHS]);

function sitePath(url) {
  try { return new URL(url).pathname.toLowerCase(); } catch (_) { return ""; }
}

function belongsInApp(url) {
  return isSite(url) && APP_PATHS.has(sitePath(url));
}

// Decide what happens when the app is about to go to `url`. Returns true when the app
// should stay where it is (the address was sent elsewhere instead).
function redirectAway(url) {
  if (belongsInApp(url)) return false;
  if (isSite(url) && win && LOGIN_PATHS.has(sitePath(win.webContents.getURL()))) {
    // Signing in finishes by going to the home page: open the Studio instead.
    setImmediate(() => win.loadURL(SITE + STUDIO_PATH));
  } else {
    openOutside(url);
  }
  return true;
}

// Links that leave the Studio open in the normal browser. trovuz:// (the games app) is passed to Windows.
function openOutside(url) {
  try {
    const protocol = new URL(url).protocol;
    if (protocol === "https:" || protocol === "http:" || protocol === "trovuz:") shell.openExternal(url);
  } catch (_) { /* Ignore anything that isn't a valid address. */ }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: "TROVUZ Create",
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#1b1f26",
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.once("ready-to-show", () => { win.maximize(); win.show(); });
  // Keep the app's name in the title bar instead of each page's title.
  win.on("page-title-updated", (event) => event.preventDefault());

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (belongsInApp(url)) win.loadURL(url);
    else openOutside(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (redirectAway(url)) event.preventDefault();
  });
  // Server redirects too (for example a page that sends signed-out people somewhere else).
  win.webContents.on("will-redirect", (event, url) => {
    if (redirectAway(url)) event.preventDefault();
  });

  win.loadURL(startAddress(pendingUrl));
  pendingUrl = "";
}
