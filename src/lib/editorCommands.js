/* Formatting for the contenteditable note body. `root` is always the editor element. */

export const TOOLS = [
  ['h', 'Heading', 'h2'], ['b', 'Bold', 'bold'], ['i', 'Italic', 'italic'], ['u', 'Underline', 'underline'],
  ['s', 'Strikethrough', 'strikeThrough'], ['hl', 'Highlighter', 'hl'], '|',
  ['todo', 'Checklist', 'todo'], ['ul', 'Bullet points', 'insertUnorderedList'], ['ol', 'Numbered list', 'insertOrderedList'],
  ['q', 'Quote', 'quote'], ['hr', 'Divider', 'hr'], '|',
  ['mic', 'Voice note', 'voice'], '|',
  ['undo', 'Undo', 'undo'], ['redo', 'Redo', 'redo'],
];
export const QUICK_TOOLS = TOOLS.slice(1, 5);
export const MARKERS = [['Lemon', '#fff27a'], ['Mint', '#b8f5d4'], ['Bubblegum', '#ffc4e1'], ['Sky', '#bfe3ff'], ['Grape', '#e0ccff']];
export const SLASH_ITEMS = [
  ['Heading', 'Big bold title', 'h', 'h2'], ['Checklist', 'Tick things off', 'todo', 'todo'],
  ['Bullet points', 'Simple list', 'ul', 'insertUnorderedList'], ['Numbered list', 'Step by step', 'ol', 'insertOrderedList'],
  ['Quote', 'Make it stand out', 'q', 'quote'], ['Highlight', 'Lemon marker', 'hl', 'mark:#fff27a'],
  ['Divider', 'Split sections', 'hr', 'hr'],
];
/** Typed at the start of a line, these turn into blocks. */
export const SHORTCUTS = {
  '- ': 'insertUnorderedList', '* ': 'insertUnorderedList', '1. ': 'insertOrderedList',
  '[] ': 'todo', '[ ] ': 'todo', '# ': 'h2', '> ': 'quote', '---': 'hr',
};

function closest(root, test) {
  let n = getSelection().anchorNode;
  while (n && n !== root) {
    if (test(n)) return n;
    n = n.parentNode;
  }
  return null;
}
const currentList = root => closest(root, n => n.nodeName === 'UL' || n.nodeName === 'OL');
export const inListItem = root => !!closest(root, n => n.nodeName === 'LI');
const currentBlock = () => (document.queryCommandValue('formatBlock') || '').toUpperCase();
const isTodo = list => !!list && list.classList.contains('todo');

export function applyCommand(root, cmd) {
  const exec = (c, arg) => document.execCommand(c, false, arg);
  if (cmd === 'h2' || cmd === 'quote') {
    const tag = cmd === 'h2' ? 'H2' : 'BLOCKQUOTE';
    exec('formatBlock', currentBlock() === tag ? 'P' : tag);
  } else if (cmd === 'todo') {
    const list = currentList(root);
    if (isTodo(list)) return exec('insertUnorderedList');
    if (!list || list.nodeName !== 'UL') exec('insertUnorderedList');
    currentList(root)?.classList.add('todo');
  } else if (cmd === 'hr') {
    exec('insertHTML', '<hr><p><br></p>');
  } else if (cmd.startsWith('mark:')) {
    exec('styleWithCSS', true);
    exec('hiliteColor', cmd.slice(5));
    exec('styleWithCSS', false);
  } else {
    exec(cmd);
  }
}

/** Which toolbar buttons should look pressed for the current selection. */
export function activeFormats(root) {
  const on = {};
  if (!root.contains(getSelection().anchorNode)) return on;
  for (const c of ['bold', 'italic', 'underline', 'strikeThrough', 'insertOrderedList']) on[c] = document.queryCommandState(c);
  const list = currentList(root);
  on.todo = isTodo(list);
  on.insertUnorderedList = list?.nodeName === 'UL' && !on.todo;
  on.h2 = currentBlock() === 'H2';
  on.quote = currentBlock() === 'BLOCKQUOTE';
  return on;
}

/** Replaces the typed "# " or "/menu" text. An emptied line keeps a <br>, or the caret would jump to the line above. */
export function setLineText(root, node, text) {
  if (text) {
    node.textContent = text;
    return getSelection().collapse(node, text.length);
  }
  const br = document.createElement('br');
  let line = node.parentNode;
  if (line === root) {
    line = document.createElement('p');
    node.replaceWith(line);
    line.append(br);
  } else if (line.childNodes.length === 1) {
    node.replaceWith(br);
  } else {
    node.textContent = '';
    return;
  }
  getSelection().collapse(line, 0);
}
