import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Hero } from '../components/Hero';
import { About } from '../components/About';
import { JourneyIllustration } from '../components/JourneyIllustration';
import { HowItWorks } from '../components/HowItWorks';
import { KeyFeatures } from '../components/KeyFeatures';
import { Footer } from '../components/Footer';

export function LandingPage() {
  const navigate = useNavigate();

  const handleOpenAuth = (mode = 'login') => {
    navigate(mode === 'register' ? '/register' : '/login');
  };

  return (
    <div className="ot-app">
      <Navbar onOpenAuth={handleOpenAuth} />
      <main>
        <Hero onOpenAuth={handleOpenAuth} />
        <About />
        <JourneyIllustration />
        <HowItWorks />
        <KeyFeatures onOpenAuth={handleOpenAuth} />
      </main>
      <Footer onOpenAuth={handleOpenAuth} />
    </div>
  );
}
