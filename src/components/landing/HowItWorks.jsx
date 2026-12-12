const STEPS = [
  ['Create your account', 'Pick a username, add your mobile number and set a password.'],
  ['Add your notes', 'Write a note, choose a category, add a reminder or checklist.'],
  ['Check your overview', 'See everything that matters at a glance.'],
];

export default function HowItWorks() {
  return (
    <section className="how" id="how">
      <div className="wrap">
        <h2>Up and running in a minute.</h2>
        <div className="steps">
          {STEPS.map(([title, text], i) => <div key={title}><span>{i + 1}</span><b>{title}</b><p>{text}</p></div>)}
        </div>
      </div>
    </section>
  );
}
