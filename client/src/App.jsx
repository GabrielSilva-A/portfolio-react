import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { getPortfolioData, submitContactForm } from './services/portfolioApi';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import About from './pages/About';
import Projects from './pages/Projects';
import Contact from './pages/Contact';

function App() {
  const [data, setData] = useState(null);
  const [formStatus, setFormStatus] = useState(null);

  useEffect(() => {
    async function loadPortfolio() {
      const json = await getPortfolioData();
      setData(json);
    }

    loadPortfolio();
  }, []);

  if (!data) {
    return <div className="loading">Cargando portfolio...</div>;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const payload = Object.fromEntries(formData.entries());

    const result = await submitContactForm(payload);
    setFormStatus(result);
    e.target.reset();
  };

  return (
    <>
      <Navbar name={data.name} />

      <main>
        <Routes>
          <Route path="/" element={<Home data={data} />} />
          <Route path="/about" element={<About data={data} />} />
          <Route path="/projects" element={<Projects data={data} />} />
          <Route path="/contact" element={<Contact data={data} onSubmit={handleSubmit} formStatus={formStatus} />} />
        </Routes>
      </main>

      <Footer name={data.name} socialLinks={data.social_links} />
    </>
  );
}

export default App;
