/* Drawings for the automotive service lessons. The step-by-step pictures are in service-art.mjs. */
const T = (x, y, s, cls = 'small', a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${cls}">${s}</text>`;
const P = (d, more = '') => `<path class="w" d="${d}" ${more}/>`;
const tip = (x, y, turn) => `<path class="me-tip" transform="translate(${x} ${y}) rotate(${turn})" d="M0 0L-10 -5V5Z"/>`;

export function serviceFigures({ svg }) {
  const tread = (x, name, why, worn) => {
    const top = worn === 'edges' ? 'Q-40 34 -34 22Q0 8 34 22Q40 34 40 44' : worn === 'middle' ? 'V16Q-30 12 -20 17Q0 28 20 17Q30 12 40 16V44' : 'V40Q-34 30 -10 17Q20 12 40 14V44';
    return `<g transform="translate(${x} 0)"><path d="M-40 44V14Q0 10 40 14V44" fill="none" stroke="#8fa79c" stroke-dasharray="4 3"/><path d="M-40 44${top}Q40 92 26 96H-26Q-40 92 -40 44Z" fill="#2b3134" stroke="#cfe3d9" stroke-width="1.6"/>${[-20, 0, 20].map(g => `<path d="M${g} ${worn === 'middle' && !g ? 27 : 20}V34" stroke="#0a1512" stroke-width="4"/>`).join('')}${T(0, 118, name, 'lbl')}${T(0, 136, why)}</g>`;
  };
  const F = {
    'tire-code': { cap: 'The size is one code in two units: millimeters for the width, inches for the wheel.',
      alt: 'The sidewall code P205/55R16 91H, taken apart. P: passenger car. 205: width in millimeters. 55: sidewall height as a percentage of the width. R: radial. 16: wheel diameter in inches. 91H: load index 91 and speed rating H. Beside it, a tire cut through shows the width and the sidewall height.',
      draw: () => svg(360, 270, F['tire-code'].alt, `<rect x="14" y="10" width="332" height="44" rx="8" fill="#1d2326" stroke="#8fa79c"/><text x="180" y="41" text-anchor="middle" style="font:700 25px var(--mono);fill:#fff">P205/55R16 91H</text>`
        + [['P', 'passenger car'], ['205', 'width, in mm'], ['55', 'sidewall height, 55% of the width'], ['R', 'radial'], ['16', 'wheel diameter, in inches'], ['91H', 'load index and speed rating']].map(([a, b], i) => T(48, 84 + i * 21, a, 'lbl', 'end') + T(58, 84 + i * 21, b, 'small', 'start')).join('')
        + `<g transform="translate(296 150)"><path d="M-38 -34Q0 -40 38 -34Q48 6 26 32H16Q34 4 28 -22Q0 -27 -28 -22Q-34 4 -16 32H-26Q-48 6 -38 -34Z" fill="#2b3134" stroke="#cfe3d9" stroke-width="1.6"/><path d="M-26 36H26" stroke="#b9c3c8" stroke-width="7"/><path class="me-dim" d="M-42 -50H42M-42 -56V-44M42 -56V-44M54 -36V32M49 -36H59M49 32H59"/></g>` + T(296, 92, '205 mm') + T(296, 208, 'sidewall height:') + T(296, 225, '113 mm')) },
    'tread-wear': { cap: 'Three tires cut through. The dashed line shows the new tread.',
      alt: 'Three worn treads. Both edges worn: too little air. Middle worn: too much air. One edge worn: the wheel points or leans the wrong way.',
      draw: () => svg(360, 146, F['tread-wear'].alt, tread(62, 'Both edges', 'too little air', 'edges') + tread(180, 'Middle', 'too much air', 'middle') + tread(298, 'One edge', 'alignment', 'one')) },
    'brake-lines': { cap: 'Two circuits, split diagonally: blue and orange. If one leaks, the other still brakes two wheels.',
      alt: 'A car from above. The pedal pushes through the booster on the master cylinder, which has two outlets. The first circuit runs to the left front and right rear wheels, the second to the right front and left rear wheels.',
      draw: () => svg(360, 250, F['brake-lines'].alt, '<rect class="w faint" x="60" y="34" width="286" height="182" rx="34"/>'
        + [[104, 40, 'left front'], [104, 210, 'right front'], [294, 40, 'left rear'], [294, 210, 'right rear']].map(([x, y, n]) => `<rect x="${x - 25}" y="${y - 11}" width="50" height="22" rx="6" fill="#2b3134" stroke="#cfe3d9"/>${T(x, y < 100 ? y - 16 : y + 27, n)}`).join('')
        + '<path d="M196 96H172V68H104V52M172 82H232V176H294V198" fill="none" stroke="#7fb2ff" stroke-width="3.4"/><path d="M196 112H158V182H104V198M158 146H262V68H294V52" fill="none" stroke="#e8935a" stroke-width="3.4"/>'
        + '<rect x="188" y="88" width="34" height="32" rx="4" fill="#a3adb3" stroke="#39434a"/>' + T(150, 106, 'master cylinder', 'small', 'end') ) },
    caliper: { cap: 'A floating caliper, cut through from above. One piston works both pads.',
      alt: 'A disc on edge between two pads. On the left, a piston in the caliper pushes the inner pad to the right against the disc. The caliper body reaches over the disc to the outer pad. It slides to the left and pulls the outer pad against the disc. A rubber seal sits around the piston.',
      draw: () => svg(360, 230, F.caliper.alt, '<path d="M54 44H300V166H262V82H146V96H112V150H146V166H54Z" fill="#8d2a20" stroke="#f2a59a" stroke-width="1.6"/><path d="M112 100H156V146H112Z" fill="#c3ccd0" stroke="#39434a"/><path d="M92 100H112V146H92Z" fill="#e2bb55"/><path d="M124 95H134V101H124ZM124 145H134V151H124Z" fill="#111"/>'
        + '<path d="M156 90H164V160H156ZM246 90H254V160H246Z" fill="#c3ccd0"/><path d="M164 92H184V158H164ZM226 92H246V158H226Z" fill="#6b4a36" stroke="#d9a441" stroke-width=".8"/><path d="M190 56H220V206H190Z" fill="#a5adb1" stroke="#e9eeec"/>'
        + P('M118 123H146', 'style="stroke:#1b0f06;stroke-width:3"') + '<path d="M152 123L142 118V128Z" fill="#1b0f06"/>' + '<path d="M288 28H246" stroke="#ffd34d" stroke-width="3"/>' + tip(238, 28, 180) + T(296, 33, 'slides', 'small', 'start')
        + T(205, 222, 'disc') + T(174, 178, 'pad') + T(236, 178, 'pad') + T(84, 192, 'piston, with fluid behind it') + '<path class="me-dim" d="M102 180V148"/>' + T(70, 30, 'seal') + '<path class="me-dim" d="M84 33L128 94"/>') },
  };
  return F;
}
