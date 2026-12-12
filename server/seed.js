import { hashPassword } from './lib/crypto.js';

const todo = items => '<ul class="todo">' + items.map(([text, done]) => `<li${done ? ' class="done"' : ''}>${text}</li>`).join('') + '</ul>';
const note = (path, title, text, html = `<p>${text}</p>`) => ({ path, title, text, html });
const HOUR = 3_600_000;
const REMIND_IN = { 'Sprint goals': 3 * HOUR, 'Weekend plan': 26 * HOUR, 'Haldi checklist': 50 * HOUR, 'Ring ceremony': 120 * HOUR };
const MARRIAGE = ['Personal', 'Marriage'];

const NOTES = [
  note(['Work'], 'Sprint goals', 'Finish login flow, fix search bug, demo on Friday.'),
  note(['Personal'], 'Weekend plan', 'Clean the room, visit grandparents, movie night.'),
  note(['Ideas'], 'InfoPad features', 'Categories, reminders, checklists, colour tags.'),
  note(['Shopping'], 'Groceries', 'Milk, rice, dal, vegetables, tea.'),
  note(MARRIAGE, 'Guest list', 'Draft guest list, about 250 people. Confirm with both families.'),
  note([...MARRIAGE, 'Haldi'], 'Haldi checklist', 'Book marigold decor. Order haldi paste. Yellow outfits for family.', todo([['Book marigold decor', 1], ['Order haldi paste', 0], ['Yellow outfits for family', 0]])),
  note([...MARRIAGE, 'Haldi'], 'Music', 'Dhol player confirmed for 10 AM.'),
  note([...MARRIAGE, 'Engagement'], 'Ring ceremony', 'Ring sizing. Venue booked. Photographer.', todo([['Ring sizing', 1], ['Venue booked', 1], ['Photographer', 0]])),
  note([...MARRIAGE, 'Sangeet'], 'Dance practice', 'Practice every Sunday at 6 PM. Three group songs, two couple songs.'),
];

/** Creates demo / demo1234 with sample notes. Development only. */
export async function seedDemo({ accounts, categories, notes }) {
  if (await accounts.findUser('demo')) return;
  const user = await accounts.createUser({ username: 'demo', mobile: '9876543210', passwordHash: await hashPassword('demo1234') });
  for (const name of ['Work', 'Personal', 'Ideas', 'Shopping', 'Finance']) await categories.ensurePath(user.id, [name]);
  for (const { path, ...rest } of [...NOTES].reverse()) {
    const { id } = await categories.ensurePath(user.id, path);
    await notes.create(user.id, { ...rest, categoryId: id, collaborators: [], remindAt: REMIND_IN[rest.title] ? Date.now() + REMIND_IN[rest.title] : null });
  }
}
