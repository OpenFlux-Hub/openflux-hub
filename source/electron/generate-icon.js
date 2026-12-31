const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');

const MONOCHROME_LOGO_SVG = `
<svg viewBox="0 0 512 512" width="512" height="512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sq_bg" x1="256" y1="32" x2="256" y2="480" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="55%" stop-color="#F8F9FB" />
      <stop offset="100%" stop-color="#F1F3F6" />
    </linearGradient>
    <linearGradient id="sq_stroke" x1="256" y1="32" x2="256" y2="480" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E3E6EC" />
      <stop offset="100%" stop-color="#D2D6DF" />
    </linearGradient>
  </defs>
  <rect
    x="32" y="32"
    width="448" height="448"
    rx="108" ry="108"
    fill="url(#sq_bg)"
    stroke="url(#sq_stroke)"
    stroke-width="3.5"
  />
  <g>
    <rect x="112" y="168" width="240" height="72" rx="36" ry="36" fill="#18191C" />
    <rect x="160" y="272" width="240" height="72" rx="36" ry="36" fill="#18191C" fill-opacity="0.42" />
  </g>
</svg>
`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    transparent: true,
    frame: false,
    webPreferences: {
      offscreen: true,
    },
  });

  const html = `<!DOCTYPE html>
<html>
<head>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 512px;
      height: 512px;
      background: transparent;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    svg {
      display: block;
      width: 512px;
      height: 512px;
    }
  </style>
</head>
<body>${MONOCHROME_LOGO_SVG}</body>
</html>`;

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));

  setTimeout(async () => {
    const image = await win.webContents.capturePage();
    const pngBuffer = image.toPNG();

    fs.writeFileSync(path.join(__dirname, 'icon.png'), pngBuffer);
    fs.writeFileSync(path.join(__dirname, '../public/icon.png'), pngBuffer);
    console.log('Successfully generated monochrome squircle icon.png (512x512)!');
    app.quit();
  }, 500);
});
