/** Extended blocks written as block quotes beginning "[!KIND]". The application renders each natively. */
const CALLOUTS = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'];
const BLOCKS = ['DETAILS', 'STEPS', 'GALLERY', 'FEATURE', 'VIDEO'];

/** Built-in symbols the application can draw for collections and sections. */
export const ICONS = ['audio', 'sun', 'sensor', 'target', 'file', 'gear', 'play', 'stop', 'pause', 'muted', 'full', 'back',
  'chevron', 'export', 'search', 'magnetic', 'motion', 'gyro', 'pressure', 'proximity', 'interference', 'arrow_up',
  'arrow_down', 'camera', 'info', 'pencil', 'crosshair', 'waveform', 'home', 'store', 'user', 'ghost', 'book',
  'map_pin', 'calendar', 'double_chevron', 'filter'];

/** Returns a description of each malformed extended block. */
export function blockProblems(tokens) {
  const problems = [];
  for (let start = 0; start < tokens.length; start++) {
    if (tokens[start].type !== 'blockquote_open') continue;
    let end = start + 1;
    while (end < tokens.length && !(tokens[end].type === 'blockquote_close' && tokens[end].level === tokens[start].level)) end++;
    const inside = tokens.slice(start + 1, end);
    const first = inside.find(t => t.type === 'inline');
    if (!first || !first.content.startsWith('[!')) continue;
    const line = first.content.split('\n')[0];
    const match = line.match(/^\[!([A-Z]+)\](.*)$/);
    const kind = match?.[1];
    if (!kind || ![...CALLOUTS, ...BLOCKS].includes(kind)) {
      problems.push('unknown block marker ' + line.slice(0, 40));
      continue;
    }
    const children = inside.flatMap(t => t.children || []);
    if (kind === 'DETAILS' && !match[2].trim()) problems.push('DETAILS needs a title on its first line');
    if (kind === 'STEPS' && !inside.some(t => t.type === 'ordered_list_open' || t.type === 'bullet_list_open')) problems.push('STEPS needs a list');
    if (kind === 'GALLERY' && children.filter(t => t.type === 'image').length < 2) problems.push('GALLERY needs at least two images');
    if (kind === 'VIDEO') {
      const links = children.filter(t => t.type === 'link_open').map(t => t.attrGet('href'));
      if (links.length !== 1 || !links[0].startsWith('https://')) problems.push('VIDEO needs exactly one https link');
    }
  }
  return problems;
}
