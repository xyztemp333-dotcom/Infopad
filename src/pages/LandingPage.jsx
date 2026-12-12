import Footer from '../components/Footer.jsx';
import Features from '../components/landing/Features.jsx';
import GlobalNav from '../components/landing/GlobalNav.jsx';
import Hero from '../components/landing/Hero.jsx';
import HowItWorks from '../components/landing/HowItWorks.jsx';

export default function LandingPage() {
  return (
    <div id="site">
      <GlobalNav />
      <main><Hero /><Features /><HowItWorks /></main>
      <Footer />
    </div>
  );
}
