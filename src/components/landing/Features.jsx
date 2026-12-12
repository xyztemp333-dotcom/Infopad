import Icon from '../Icon.jsx';

const CHIPS = [['#0a66e8', 'Work'], ['#f5a623', 'Personal'], ['#a259e6', 'Ideas'], ['#34a853', 'Shopping'], ['#e8467c', 'Finance']];
const REMINDERS = [['Today, 6 PM', 'Team call follow-up', 'Work'], ['Tomorrow', 'Pay electricity bill', 'Finance'], ['Wednesday', 'Birthday gift for Mom', 'Personal']];
const NUMBERS = [[48, 'Notes'], [5, 'Categories'], [4, 'Reminders'], [3, 'Open points']];

const Tile = ({ id, title, text, dark, children }) => (
  <div className={dark ? 'tile dark' : 'tile'} id={id}><h2>{title}</h2><p className="sub">{text}</p>{children}</div>
);

export default function Features() {
  return (
    <section className="tiles">
      <Tile id="categories" title="Categories." text="Work, Personal, Ideas or your own. Every note has a home and a colour.">
        <div className="vis chips">
          {CHIPS.map(([color, name]) => <span key={name}><i className="dot" style={{ background: color }} />{name}</span>)}
          <span>+ New category</span>
        </div>
      </Tile>
      <Tile id="reminders" title="Reminders." text="Give any note a date and time. See what is next before it is late.">
        <div className="vis list">
          {REMINDERS.map(([when, what, category]) => <div key={what}><time>{when}</time><span>{what}<small>{category}</small></span></div>)}
        </div>
      </Tile>
      <Tile id="checklists" title="Checklists." text="Turn a note into points and tick them off as you go.">
        <div className="vis list">
          <div><i className="box on"><Icon name="check" size={12} stroke={3} color="#fff" /></i><span className="done">Buy groceries</span></div>
          <div><i className="box" /><span>Send invoice to client</span></div>
          <div><i className="box" /><span>Book train tickets</span></div>
        </div>
      </Tile>
      <Tile dark title="One calm overview." text="Your notes, categories, reminders and open points, the moment you log in.">
        <div className="nums">{NUMBERS.map(([n, label]) => <div key={label}><strong>{n}</strong><span>{label}</span></div>)}</div>
      </Tile>
    </section>
  );
}
