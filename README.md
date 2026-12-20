# TROVUZ Create

The Windows app for TROVUZ Studio. It opens trovuz.com/create.html in its own window,
signed in to the same account as the website.

## How it connects to the website

- On Windows, clicking **Create** on trovuz.com opens `trovuz-create://open?path=/create.html&ticket=…`
  (see `trovuz-create-launch.js` in the website). People can pick **Use Studio in browser** instead,
  and can tick a box to always use the browser.
- The app loads `/api/launch-ticket/redeem?ticket=…&next=/create.html`. The server only redeems
  tickets for requests whose User-Agent contains `TROVUZCreate/`, which this app adds.
- The app only shows the Studio and the log-in / sign-up pages; after signing in it goes to the
  Studio. Every other page (home, games, market, other sites) opens in the normal browser.
- Links to other sites open in the normal browser. Play buttons still go to the TROVUZ games app.

## Build the installer

On a Windows PC with Node.js 20 or newer:

```
npm install
npm start        # try it without installing
npm run dist     # makes dist/TROVUZ-Create-Setup.exe
```

Or use the GitHub repository `ColbyPearson/trovuz-create` (the download page links to it):
publish a new release there, such as `v1.0.0`, and the workflow in
`.github/workflows/release.yml` builds the installer on Windows and attaches it to that release.
