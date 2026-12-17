import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { getPortfolioData, submitContactForm } from './services/portfolioApi';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import About from './pages/About';
import Projects from './pages/Projects';
import Contact from './pages/Contact';
import Admin from './pages/Admin';

const emptyDraft = { name: '', email: '', subject: '', message: '' };

function PublicPortfolio() {
  const [data, setData] = useState(null);
  const [formStatus, setFormStatus] = useState(null);

  const [draft, setDraft] = useState(emptyDraft);
  const [loadFailed, setLoadFailed] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getPortfolioData(controller.signal)
      .then(portfolio => {
        if (!controller.signal.aborted) setData(portfolio);
      })
      .catch(error => {
        if (!controller.signal.aborted) setLoadFailed(error.message === 'PORTFOLIO_NOT_CONFIGURED' ? 'missing' : 'error');
      });
    return () => controller.abort();
  }, [attempt]);

  if (loadFailed) {
    return (
      <main className="loading load-error">
        <p role="alert">{loadFailed === 'missing' ? 'El portfolio todavía no está disponible.' : 'No pudimos cargar el portfolio.'}</p>
        <button className="btn btn-primary" onClick={() => {
          setLoadFailed(null);
          setAttempt(value => value + 1);
        }}>Reintentar</button>
      </main>
    );
  }

  if (!data) {
    return <div className="loading" role="status">Cargando portfolio...</div>;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: value }));
    setFormStatus(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (formStatus?.pending) return;
    setFormStatus({ pending: true });
    const result = await submitContactForm(draft);
    if (result.success) setDraft(emptyDraft);
    setFormStatus(result);
  }

  return (
    <>
      <Navbar name={data.name} />

      <main>
        <Routes>
          <Route path="/" element={<Home data={data} />} />
          <Route path="/about" element={<About data={data} />} />
          <Route path="/projects" element={<Projects data={data} />} />
          <Route path="/contact" element={<Contact data={data} draft={draft} onChange={handleChange} onSubmit={handleSubmit} formStatus={formStatus} />} />
        </Routes>
      </main>

      <Footer name={data.name} socialLinks={data.social_links} />
    </>
  );
}

function App() {
  return <Routes><Route path="/admin" element={<Admin />} /><Route path="/*" element={<PublicPortfolio />} /></Routes>;
}

export default App;
