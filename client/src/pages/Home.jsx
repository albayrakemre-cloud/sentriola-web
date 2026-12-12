import { Link } from 'react-router-dom';

const tools = [
  { to: '/url', title: 'URL Checker', text: 'Paste a link and see how risky it looks, with the reasons.' },
  { to: '/sms', title: 'SMS Checker', text: 'Paste a message and find the scam warning signs inside it.' },
  { to: '/password', title: 'Password Generator', text: 'Create a strong random password in one click.' },
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>Sentriola Web</h1>
        <p>
          Check whether a link or an SMS message looks dangerous, and create strong passwords.
        </p>
      </section>

      <section className="grid-3">
        {tools.map((t) => (
          <Link key={t.to} to={t.to} className="card tool-card">
            <h2>{t.title}</h2>
            <p className="muted">{t.text}</p>
          </Link>
        ))}
      </section>
    </>
  );
}