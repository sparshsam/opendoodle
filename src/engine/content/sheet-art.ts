/**
 * Original OpenDoodle coloring sheets — hand-composed SVG line art.
 * Every sheet uses a 1200×1500 portrait canvas with bold, closed regions that
 * fill beautifully with the bucket tool (paint tucks under the anti-aliased lines).
 */

export interface ColoringSheet {
  id: string;
  title: string;
  description: string;
  svg: string;
  /** Suggested color palette for this sheet. */
  paletteId: string;
}

function wrap(body: string, strokeWidth = 4): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1500" width="1200" height="1500" fill="none" stroke="#1f1b18" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const rot = (deg: number, cx: number, cy: number, inner: string) =>
  `<g transform="rotate(${deg} ${cx} ${cy})">${inner}</g>`;
const at = (x: number, y: number, inner: string, scale = 1, deg = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${scale})">${inner}</g>`;

function ringDots(cx: number, cy: number, radius: number, count: number, r: number): string {
  return range(count)
    .map((k) => {
      const a = (k / count) * Math.PI * 2;
      return `<circle cx="${(cx + Math.cos(a) * radius).toFixed(1)}" cy="${(cy + Math.sin(a) * radius).toFixed(1)}" r="${r}"/>`;
    })
    .join('');
}

// 1. Mandala Bloom -----------------------------------------------------------
function mandalaBloom(): string {
  const cx = 600;
  const cy = 750;
  const largePetal = `<path d="M600 750 C688 640 688 508 600 400 C512 508 512 640 600 750 Z"/>`;
  const midPetal = `<path d="M600 750 C640 698 640 636 600 584 C560 636 560 698 600 750 Z"/>`;
  const innerPetal = `<path d="M600 750 C630 706 630 656 600 616 C570 656 570 706 600 750 Z"/>`;
  return wrap(
    `
    <circle cx="${cx}" cy="${cy}" r="510"/>
    <circle cx="${cx}" cy="${cy}" r="468"/>
    ${ringDots(cx, cy, 489, 40, 6)}
    ${range(12).map((k) => rot(k * 30, cx, cy, largePetal)).join('')}
    ${range(12).map((k) => rot(k * 30 + 15, cx, cy, midPetal)).join('')}
    <circle cx="${cx}" cy="${cy}" r="196"/>
    ${range(12).map((k) => rot(k * 30, cx, cy, `<circle cx="600" cy="572" r="17"/>`)).join('')}
    <circle cx="${cx}" cy="${cy}" r="164"/>
    ${range(6).map((k) => rot(k * 60, cx, cy, innerPetal)).join('')}
    ${range(6).map((k) => rot(k * 60 + 30, cx, cy, `<circle cx="600" cy="676" r="15"/>`)).join('')}
    <circle cx="${cx}" cy="${cy}" r="46"/>
    <circle cx="${cx}" cy="${cy}" r="20"/>
    ${range(6).map((k) => rot(k * 60 + 30, cx, cy, `<path d="M600 750 C614 716 614 692 600 670 C586 692 586 716 600 750 Z"/>`)).join('')}
    `,
    4.5,
  );
}

// 2. Botanical Sprig ---------------------------------------------------------
function botanicalSprig(): string {
  const leaf = `<path d="M0 0 C46 -56 46 -142 0 -206 C-46 -142 -46 -56 0 0 Z"/><path d="M0 -16 L0 -186" stroke-width="3"/>`;
  const leaves = [
    [586, 1210, 48, 1.05],
    [614, 1090, -44, 0.98],
    [582, 968, 50, 0.95],
    [618, 838, -42, 0.86],
    [588, 716, 46, 0.78],
    [612, 600, -40, 0.66],
    [592, 492, 44, 0.54],
    [608, 396, -36, 0.42],
  ]
    .map(([x, y, a, s]) => at(x, y, leaf, s, a))
    .join('');
  const blossom = (x: number, y: number, petals: number, size: number) =>
    at(
      x,
      y,
      range(petals)
        .map((k) =>
          rot(
            (k * 360) / petals,
            0,
            0,
            `<path d="M0 0 C30 -34 34 -104 0 -130 C-34 -104 -30 -34 0 0 Z"/>`,
          ),
        )
        .join('') + `<circle cx="0" cy="0" r="28"/><circle cx="0" cy="0" r="10"/>`,
      size,
    );
  const berry = (x: number, y: number, r: number) =>
    `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.25}" r="${r * 0.18}" stroke-width="2.5"/>`;
  return wrap(`
    <path d="M600 1420 C566 1170 642 962 600 730 C568 568 622 450 600 318" stroke-width="6"/>
    ${leaves}
    ${blossom(600, 300, 10, 1.25)}
    ${blossom(392, 690, 7, 0.82)}
    ${blossom(838, 618, 7, 0.76)}
    <path d="M600 690 C540 700 470 710 420 690" stroke-width="4"/>
    <path d="M600 618 C660 630 730 632 790 610" stroke-width="4"/>
    ${berry(692, 1182, 22)}
    ${berry(730, 1218, 15)}
    ${berry(666, 1228, 12)}
    ${berry(704, 1256, 26)}
    <path d="M600 1410 C470 1360 350 1368 270 1424 C360 1470 500 1470 600 1420 Z"/>
    <path d="M600 1410 C730 1362 850 1370 932 1424 C840 1472 700 1470 600 1420 Z"/>
    <path d="M360 1440 L420 1392 M520 1432 L472 1398 M820 1440 L760 1392 M676 1432 L726 1398" stroke-width="3"/>
  `);
}

// 3. Garden Butterflies ------------------------------------------------------
function gardenButterflies(): string {
  const wing = `
    <path d="M0 0 C-130 -230 -360 -330 -400 -180 C-440 -20 -280 100 -40 90 Z"/>
    <path d="M-40 90 C-200 100 -360 190 -320 330 C-270 470 -100 380 -10 240 Z"/>
    <path d="M-310 -170 C-260 -120 -200 -80 -150 -60 C-210 -30 -280 -40 -320 -70 Z"/>
    <circle cx="-290" cy="-60" r="26"/>
    <circle cx="-215" cy="240" r="20"/>
    <path d="M-330 200 C-280 220 -240 250 -210 290" stroke-width="3"/>
  `;
  const smallButterfly = `
    <path d="M0 0 C-110 -190 -300 -240 -320 -110 C-336 10 -200 80 -20 70 Z"/>
    <path d="M-20 70 C-140 76 -250 150 -220 250 C-186 350 -60 280 -6 170 Z"/>
    <ellipse cx="0" cy="110" rx="18" ry="100"/>
    <circle cx="0" cy="-6" r="24"/>
    <path d="M-8 -24 C-30 -70 -60 -90 -82 -82 M8 -24 C30 -70 60 -90 82 -82"/>
    <circle cx="-84" cy="-84" r="8"/><circle cx="84" cy="-84" r="8"/>
  `;
  return wrap(`
    <g transform="translate(600 690)">
      <g id="wings">${wing}</g>
      <g transform="scale(-1 1)">${wing}</g>
      <ellipse cx="0" cy="90" rx="30" ry="170"/>
      <circle cx="0" cy="-100" r="34"/>
      <path d="M-14 -128 C-40 -190 -80 -220 -110 -210 M14 -128 C40 -190 80 -220 110 -210" stroke-width="4"/>
      <circle cx="-112" cy="-212" r="10"/><circle cx="112" cy="-212" r="10"/>
      <path d="M0 20 L0 230" stroke-width="3"/>
    </g>
    ${at(230, 300, smallButterfly, 0.42, -18)}
    ${at(968, 1130, smallButterfly, 0.36, 14)}
    ${at(955, 330, smallButterfly, 0.3, 22)}
    ${at(220, 1160, `<path d="M0 0 C40 -80 40 -170 0 -240 C-40 -170 -40 -80 0 0 Z"/><circle cx="0" cy="-40" r="26"/><circle cx="0" cy="-116" r="26"/>`, 0.9, 12)}
    ${at(1040, 760, `<path d="M0 0 C30 -56 30 -120 0 -170 C-30 -120 -30 -56 0 0 Z"/>`, 0.9, 20)}
    ${ringDots(600, 1230, 320, 9, 10)}
    ${range(5).map((k) => `<circle cx="${280 + k * 160}" cy="${1330 + (k % 2) * 26}" r="${14 + (k % 3) * 4}"/>`).join('')}
  `);
}

// 4. Stargazer ---------------------------------------------------------------
function stargazer(): string {
  const sparkle = (x: number, y: number, s = 1) =>
    at(
      x,
      y,
      `<path d="M0 -44 C8 -12 12 -8 44 0 C12 8 8 12 0 44 C-8 12 -12 8 -44 0 C-12 -8 -8 -12 0 -44 Z"/>`,
      s,
    );
  const cloud = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      `<path d="M-120 40 C-180 40 -200 -10 -160 -34 C-150 -80 -90 -90 -66 -58 C-40 -110 50 -110 68 -56 C112 -78 164 -44 152 4 C178 26 150 52 112 44 Z"/>`,
      s,
    );
  return wrap(`
    <path d="M640 230 A330 330 0 1 0 640 890 A270 270 0 1 1 640 230 Z"/>
    <circle cx="330" cy="430" r="26"/><circle cx="390" cy="700" r="16"/><circle cx="290" cy="640" r="10"/>
    <circle cx="860" cy="390" r="104"/>
    <ellipse cx="860" cy="390" rx="190" ry="48" transform="rotate(-20 860 390)"/>
    <ellipse cx="860" cy="390" rx="140" ry="30" transform="rotate(-20 860 390)" stroke-width="3"/>
    <circle cx="860" cy="390" r="30"/>
    <circle cx="232" cy="720" r="56"/>
    <circle cx="232" cy="720" r="24"/>
    <ellipse cx="1020" cy="820" rx="44" ry="30"/>
    <ellipse cx="1020" cy="820" rx="22" ry="14" stroke-width="3"/>
    ${sparkle(380, 200, 0.9)}
    ${sparkle(1040, 180, 0.75)}
    ${sparkle(140, 960, 0.6)}
    ${sparkle(1010, 1120, 1)}
    ${sparkle(720, 1240, 0.65)}
    ${sparkle(500, 1140, 0.5)}
    <path d="M540 150 L700 90" stroke-width="4"/>
    <path d="M560 170 L620 148 M590 190 L680 158" stroke-width="3"/>
    ${cloud(250, 1180, 1.15)}
    ${cloud(850, 1300, 1.05)}
    ${cloud(1040, 1010, 0.55)}
    <circle cx="560" cy="980" r="9"/><circle cx="650" cy="1040" r="9"/><circle cx="700" cy="950" r="9"/><circle cx="620" cy="900" r="9"/>
    <path d="M560 980 L650 1040 L700 950 L620 900" stroke-width="3"/>
    ${ringDots(600, 1380, 280, 14, 6)}
  `);
}

// 5. Cozy Teacup ------------------------------------------------------------
function cozyTeacup(): string {
  const cupFlower = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      range(6)
        .map((k) => rot(k * 60, 0, 0, `<path d="M0 0 C18 -16 18 -48 0 -62 C-18 -48 -18 -16 0 0 Z"/>`))
        .join('') + `<circle cx="0" cy="0" r="12"/>`,
      s,
    );
  return wrap(`
    <ellipse cx="600" cy="1150" rx="390" ry="86"/>
    <ellipse cx="600" cy="1146" rx="300" ry="58"/>
    <path d="M356 770 C364 990 452 1090 600 1090 C748 1090 836 990 844 770 Z"/>
    <ellipse cx="600" cy="770" rx="244" ry="64"/>
    <ellipse cx="600" cy="766" rx="206" ry="46"/>
    <circle cx="690" cy="764" r="36"/>
    <path d="M690 728 L690 800 M658 764 L722 764" stroke-width="3"/>
    <path d="M844 820 C1000 796 1030 968 874 1014 C958 940 940 882 844 884 Z"/>
    <circle cx="816" cy="870" r="22"/>
    <circle cx="828" cy="926" r="18"/>
    <path d="M470 760 C462 700 512 690 500 636 C492 594 532 580 524 530" stroke-width="4"/>
    <path d="M590 748 C580 682 636 668 620 610 C610 566 654 548 642 496" stroke-width="4"/>
    <path d="M706 752 C700 700 744 688 734 640 C726 602 760 588 754 548" stroke-width="4"/>
    ${cupFlower(510, 930, 1.05)}
    ${cupFlower(690, 958, 0.9)}
    <circle cx="450" cy="884" r="11"/><circle cx="606" cy="1016" r="11"/><circle cx="756" cy="886" r="11"/>
    <path d="M806 800 C880 790 920 840 880 900" stroke-width="3"/>
    <path d="M884 900 L940 950" stroke-width="3"/>
    <rect x="912" y="944" width="92" height="112" rx="10" transform="rotate(12 958 1000)"/>
    <path d="M944 990 C960 970 976 970 992 990 C976 1010 960 1010 944 990 Z" stroke-width="3"/>
    <circle cx="246" cy="1220" r="78"/>
    <circle cx="222" cy="1196" r="10"/><circle cx="272" cy="1214" r="9"/><circle cx="246" cy="1250" r="10"/><circle cx="282" cy="1252" r="7"/>
    <circle cx="980" cy="1266" r="58"/>
    <circle cx="962" cy="1248" r="8"/><circle cx="996" cy="1272" r="8"/><circle cx="968" cy="1288" r="7"/>
    <path d="M150 1340 C360 1300 840 1300 1050 1340" stroke-width="4"/>
    <path d="M340 380 L350 340 M320 370 L300 344 M376 366 L386 338" stroke-width="3"/>
    <path d="M880 250 C896 226 924 226 940 250 C956 226 984 226 1000 250 C980 290 920 290 880 250 Z" stroke-width="3"/>
  `);
}

// 6. Mountain Lake -----------------------------------------------------------
function mountainLake(): string {
  const pine = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      `<path d="M0 -190 L74 -74 L36 -74 L94 40 L44 40 L110 156 L-110 156 L-44 40 L-94 40 L-36 -74 L-74 -74 Z"/><rect x="-16" y="156" width="32" height="66"/>`,
      s,
    );
  return wrap(`
    <circle cx="600" cy="300" r="112"/>
    ${range(12).map((k) => rot(k * 30, 600, 300, `<path d="M600 148 L620 92 L580 92 Z"/>`)).join('')}
    <path d="M120 900 L360 500 L500 700 L620 420 L790 710 L930 520 L1100 900 Z"/>
    <path d="M620 420 L690 530 L650 512 L630 548 L596 506 L572 528 Z"/>
    <path d="M360 500 L424 600 L388 584 L366 616 L334 580 Z"/>
    <path d="M120 1080 L260 760 L420 980 L640 660 L850 1020 L1030 800 L1200 1060 L1200 1140 L0 1140 L0 1090 Z"/>
    <path d="M640 660 L716 776 L672 750 L646 792 L610 744 L580 766 Z"/>
    <path d="M0 1120 C200 1092 400 1148 600 1122 C800 1096 1000 1144 1200 1112 L1200 1420 L0 1420 Z"/>
    ${pine(170, 1130, 1.05)}
    ${pine(300, 1160, 0.82)}
    ${pine(1010, 1150, 0.95)}
    ${pine(1090, 1180, 0.7)}
    <path d="M420 1200 C520 1210 560 1170 640 1190" stroke-width="3"/>
    <path d="M620 1280 C700 1290 760 1250 840 1270" stroke-width="3"/>
    <path d="M330 1320 C420 1332 500 1300 580 1318" stroke-width="3"/>
    <path d="M760 1180 C820 1190 860 1170 920 1184" stroke-width="3"/>
    <path d="M520 1380 C620 1392 700 1360 800 1378" stroke-width="3"/>
    <path d="M450 960 L560 1120 L600 1080 L640 1120 L750 960 Z" stroke-width="3"/>
    <path d="M90 470 C150 430 230 430 290 470 C250 436 150 436 90 470 Z" stroke-width="3"/>
    <path d="M870 400 C930 360 1010 360 1070 400 C1030 366 930 366 870 400 Z" stroke-width="3"/>
    <path d="M690 560 C714 536 738 536 762 560 M760 590 C780 570 800 570 820 590" stroke-width="3"/>
    <path d="M60 1440 C140 1400 200 1400 280 1440" stroke-width="3"/>
    <path d="M930 1440 C1000 1406 1080 1406 1150 1440" stroke-width="3"/>
  `);
}

// 7. Geo Garden --------------------------------------------------------------
function geoGarden(): string {
  const cactus = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      `<rect x="-38" y="-210" width="76" height="210" rx="38"/>
       <path d="M-38 -120 C-110 -120 -110 -176 -110 -176 C-110 -196 -86 -196 -86 -176 L-86 -120 Z"/>
       <path d="M38 -80 C110 -80 110 -136 110 -136 C110 -156 86 -156 86 -136 L86 -80 Z"/>
       <path d="M0 -210 L0 -30 M-22 -170 L-22 -140 M22 -160 L22 -120" stroke-width="3"/>`,
      s,
    );
  const leaf = `<path d="M0 0 C70 -40 94 -150 40 -240 C-30 -190 -44 -80 0 0 Z"/><path d="M0 0 L34 -196 M14 -70 L52 -94 M22 -120 L60 -146 M8 -34 L-18 -70" stroke-width="3"/>`;
  const pot = (x: number, y: number, w: number, h: number) =>
    `<path d="M${x - w / 2} ${y} L${x + w / 2} ${y} L${x + w * 0.38} ${y + h} L${x - w * 0.38} ${y + h} Z"/>
     <rect x="${x - w / 2 - 12}" y="${y - 26}" width="${w + 24}" height="34" rx="8"/>`;
  const arch = (x: number, y: number, w: number, h: number) =>
    `<path d="M${x} ${y + h} L${x} ${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} L${x + w} ${y + h} Z"/>`;
  const flower = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      range(8)
        .map((k) => rot(k * 45, 0, 0, `<path d="M0 0 C26 -22 26 -66 0 -86 C-26 -66 -26 -22 0 0 Z"/>`))
        .join('') + `<circle cx="0" cy="0" r="28"/><circle cx="0" cy="0" r="11"/>`,
      s,
    );
  return wrap(`
    <circle cx="930" cy="250" r="96"/>
    ${range(8).map((k) => rot(k * 45, 930, 250, `<path d="M930 116 L950 62 L910 62 Z"/>`)).join('')}
    ${arch(110, 560, 250, 560)}
    ${arch(840, 620, 250, 500)}
    ${arch(430, 760, 340, 360)}
    <path d="M352 960 L352 920 A94 94 0 0 1 540 920 L540 960" stroke-width="3"/>
    ${leaf ? at(535, 960, leaf, 0.95, -8) + at(575, 960, leaf, 0.78, 30) : ''}
    ${flower(600, 690, 1.1)}
    <path d="M600 760 L600 940" stroke-width="5"/>
    ${at(600, 880, `<path d="M0 0 C50 -20 70 -84 36 -136 C-14 -100 -24 -44 0 0 Z"/>`, 1, -30)}
    ${cactus(235, 1090, 0.9)}
    ${pot(235, 1112, 190, 150)}
    ${cactus(965, 1090, 0.72)}
    ${pot(965, 1112, 170, 140)}
    <path d="M742 1090 C742 980 700 920 660 880 M742 1090 C760 990 820 940 860 900 M742 1090 L742 860" stroke-width="5"/>
    <circle cx="660" cy="872" r="26"/><circle cx="864" cy="892" r="24"/><circle cx="742" cy="850" r="28"/>
    <path d="M60 1320 C240 1260 360 1300 520 1280 C700 1258 820 1310 1000 1270 C1080 1252 1130 1264 1150 1272 L1150 1430 L60 1430 Z"/>
    <path d="M120 1370 C300 1340 420 1380 600 1356 C780 1332 920 1380 1090 1350" stroke-width="3"/>
    ${ringDots(600, 1380, 130, 5, 12)}
    <circle cx="150" cy="1290" r="10"/><circle cx="1050" cy="1290" r="10"/><circle cx="410" cy="1300" r="8"/><circle cx="810" cy="1296" r="8"/>
  `);
}

// 8. Koi Pond ----------------------------------------------------------------
function koiPond(): string {
  const koi = `
    <path d="M0 0 C80 -112 300 -132 430 -44 C360 -8 300 8 240 8 C160 10 70 20 0 0 Z"/>
    <path d="M0 0 C-70 -70 -170 -112 -250 -96 C-200 -52 -170 -24 -160 0 C-180 24 -210 54 -246 94 C-168 112 -70 70 0 0 Z"/>
    <path d="M120 -84 C150 -150 230 -170 280 -138 C244 -112 204 -94 168 -82 Z"/>
    <path d="M120 84 C150 146 222 166 274 136 C238 110 200 94 166 82 Z"/>
    <circle cx="356" cy="-30" r="12"/>
    <circle cx="346" cy="24" r="12"/>
    <path d="M392 -30 C406 -24 406 -6 392 0" stroke-width="3"/>
    <path d="M250 -50 C270 -10 270 20 250 56 M190 -64 C214 -20 214 28 190 66 M130 -70 C156 -24 156 28 130 72 M70 -64 C96 -22 96 24 70 64" stroke-width="3"/>
    <path d="M330 -60 C350 -80 370 -76 372 -58 M330 24 C352 44 372 40 372 22" stroke-width="3"/>
  `;
  const lilyPad = (x: number, y: number, r: number, deg: number) =>
    at(
      x,
      y,
      `<path d="M0 ${-r} A${r} ${r} 0 1 0 0 ${r} A${r} ${r} 0 0 1 0 ${-r} Z" transform="rotate(0)"/>
       <path d="M0 0 L${r * 0.72} ${-r * 0.68} M0 0 L${-r * 0.86} ${r * 0.5}" stroke-width="3"/>`,
      1,
      deg,
    );
  const lotus = (x: number, y: number, s: number) =>
    at(
      x,
      y,
      `<path d="M0 0 C40 -50 40 -130 0 -180 C-40 -130 -40 -50 0 0 Z"/>
       <path d="M0 0 C80 -30 130 -94 138 -160 C60 -150 20 -80 0 0 Z"/>
       <path d="M0 0 C-80 -30 -130 -94 -138 -160 C-60 -150 -20 -80 0 0 Z"/>
       <path d="M0 0 C100 0 180 -40 220 -100 C130 -116 50 -70 0 0 Z"/>
       <path d="M0 0 C-100 0 -180 -40 -220 -100 C-130 -116 -50 -70 0 0 Z"/>`,
      s,
    );
  return wrap(`
    <ellipse cx="600" cy="770" rx="510" ry="560"/>
    <ellipse cx="600" cy="770" rx="450" ry="500" stroke-width="3"/>
    <ellipse cx="600" cy="770" rx="390" ry="440" stroke-width="2.5" stroke-dasharray="4 18"/>
    ${at(430, 640, koi, 1.02, -12)}
    ${at(790, 900, koi, 0.9, 168)}
    ${at(690, 480, koi, 0.45, 28)}
    ${lilyPad(300, 1120, 120, 0)}
    ${lilyPad(880, 420, 100, 40)}
    ${lilyPad(930, 1190, 90, 20)}
    ${lilyPad(250, 430, 76, 10)}
    ${lotus(900, 300, 0.62)}
    ${lotus(590, 1230, 0.5)}
    <path d="M120 770 C160 760 200 760 240 770" stroke-width="3"/>
    <path d="M960 770 C1000 758 1040 760 1080 772" stroke-width="3"/>
    <path d="M600 200 C610 230 610 260 596 290" stroke-width="3"/>
    <path d="M330 990 C360 980 390 984 420 996" stroke-width="3"/>
    <path d="M780 1140 C820 1128 860 1132 900 1146" stroke-width="3"/>
    <path d="M64 1320 C64 1200 78 1100 100 1020 M120 1340 C122 1220 140 1160 168 1100 M180 1350 C182 1280 200 1236 226 1200" stroke-width="5"/>
    <ellipse cx="100" cy="1000" rx="18" ry="52"/>
    <ellipse cx="168" cy="1080" rx="15" ry="44"/>
    <ellipse cx="226" cy="1180" rx="12" ry="38"/>
    <circle cx="760" cy="240" r="14"/><circle cx="330" cy="260" r="11"/><circle cx="1090" cy="560" r="12"/>
  `);
}

export const COLORING_SHEETS: ColoringSheet[] = [
  {
    id: 'mandala-bloom',
    title: 'Mandala Bloom',
    description: 'A twelve-petal flower mandala for calm, rhythmic colouring',
    svg: mandalaBloom(),
    paletteId: 'watercolor',
  },
  {
    id: 'botanical-sprig',
    title: 'Botanical Sprig',
    description: 'Wild leaves, blossoms and berries on a curving stem',
    svg: botanicalSprig(),
    paletteId: 'watercolor',
  },
  {
    id: 'garden-butterflies',
    title: 'Garden Butterflies',
    description: 'A large butterfly surrounded by smaller visitors',
    svg: gardenButterflies(),
    paletteId: 'colored-pencil',
  },
  {
    id: 'stargazer',
    title: 'Stargazer',
    description: 'A crescent moon, ringed planet and constellations to colour',
    svg: stargazer(),
    paletteId: 'pastel',
  },
  {
    id: 'cozy-teacup',
    title: 'Cozy Teacup',
    description: 'A steaming cup of tea with cookies on a quiet afternoon',
    svg: cozyTeacup(),
    paletteId: 'colored-pencil',
  },
  {
    id: 'mountain-lake',
    title: 'Mountain Lake',
    description: 'Layered peaks, pines and reflections on still water',
    svg: mountainLake(),
    paletteId: 'earth',
  },
  {
    id: 'geo-garden',
    title: 'Geo Garden',
    description: 'Arches, cacti and geometric blooms for modern colouring',
    svg: geoGarden(),
    paletteId: 'acrylic',
  },
  {
    id: 'koi-pond',
    title: 'Koi Pond',
    description: 'Two koi drifting among lily pads and lotus flowers',
    svg: koiPond(),
    paletteId: 'watercolor',
  },
];

export function getColoringSheet(id: string): ColoringSheet | null {
  return COLORING_SHEETS.find((s) => s.id === id) ?? null;
}
