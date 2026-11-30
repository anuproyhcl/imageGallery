# Moments photo gallery

A private, folder-backed photo gallery that organizes your images by year and month and opens them in a smooth, full-screen carousel. It uses only Node.js built-ins; no image paths or third-party packages need to be configured.

## Run it

Requires Node.js 20 or later.

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` to use a different port.

## Add photos

Place image files in `public/photos/<year>/<month>/`. For example:

```text
public/photos/
  2026/
    jan/
      sunrise.jpg
    February/
      birthday.webp
  2025/
    12/
      winter.png
```

Month folders can use full or abbreviated English names (case-insensitive), or numbers `1`–`12`. Supported image formats are JPEG, PNG, GIF, WebP, AVIF, and BMP. Photos are ordered by file modification time, newest first. The gallery checks for changes every 20 seconds; use the refresh button to check immediately. Empty year/month folders are hidden.

The gallery is served locally and reads files directly from this folder. Keep `public/photos/` private if you deploy the app to a network-accessible server.
