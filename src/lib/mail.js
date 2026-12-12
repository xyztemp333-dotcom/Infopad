import { EMAIL_PATTERN } from '../../shared/rules.js';
import { display } from './categories.js';

export const isEmail = m => EMAIL_PATTERN.test(m);

export function gmailUrl({ to, message, title, body, category, voiceCount }) {
  const text = (message ? message + '\n\n' : '') + title + '\n'
    + (category ? 'Category: ' + display(category) + '\n' : '') + '\n' + body
    + (voiceCount ? `\n\n(${voiceCount} voice note${voiceCount > 1 ? 's' : ''} in InfoPad)` : '')
    + '\n\nSent from InfoPad';
  return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to)
    + '&su=' + encodeURIComponent('InfoPad note: ' + title) + '&body=' + encodeURIComponent(text);
}
