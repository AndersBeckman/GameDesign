// Draws the app icons, an inked lotus on a black page: node tools/icon.cjs
const { chromium } = require('playwright'), path = require('path'), root = path.join(__dirname, '..');
const petal = (a, len, w, fill, y = 318) => `<g transform="translate(256 ${y}) rotate(${a})"><path d="M0 0C${-w} ${-len * .3} ${-w * .95} ${-len * .68} 0 ${-len}C${w * .95} ${-len * .68} ${w} ${-len * .3} 0 0Z" fill="${fill}"/><path d="M0 ${-len * .2}C${w * .12} ${-len * .4} ${-w * .08} ${-len * .55} 0 ${-len * .78}" fill="none" stroke-width="3" opacity=".55"/></g>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
<defs><radialGradient id="p" cx=".5" cy=".46" r=".75"><stop offset="0" stop-color="#1c1917"/><stop offset="1" stop-color="#080707"/></radialGradient>
<filter id="w" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="46"/><feGaussianBlur stdDeviation="1.5"/></filter>
<filter id="h" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".025" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>
<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .24 0 0 0 0 .18 0 0 0 .35 -.08"/></filter></defs>
<rect width="512" height="512" fill="url(#p)"/>
<g filter="url(#w)"><ellipse cx="256" cy="250" rx="166" ry="142" fill="#7a4238" opacity=".34"/><ellipse cx="246" cy="258" rx="122" ry="100" fill="#7a4238" opacity=".26"/></g>
<g filter="url(#h)" stroke="#cbb89c" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
${petal(-74, 170, 40, '#5a342f')}${petal(74, 170, 40, '#5a342f')}${petal(-48, 186, 46, '#673c36')}${petal(48, 186, 46, '#673c36')}${petal(-23, 200, 48, '#74463e')}${petal(23, 200, 48, '#74463e')}${petal(0, 206, 50, '#815047')}${petal(-34, 126, 38, '#7d4d44')}${petal(34, 126, 38, '#7d4d44')}${petal(0, 132, 42, '#925e53')}
<g fill="none" stroke-width="5"><path d="M112 352C160 334 206 368 256 350S350 336 402 354"/><path d="M160 384C200 372 230 394 268 382S330 374 356 384" opacity=".7"/></g></g>
<rect width="512" height="512" filter="url(#g)" opacity=".5"/></svg>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const n of [180, 192, 512]) { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<body style="margin:0;overflow:hidden">${svg}`); await p.screenshot({ path: path.join(root, `assets/icon-${n}.png`) }); }
  await b.close();
})();
