import { isProject } from '../project';

export function isStaticSite() {
  return typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io');
}

export const disabledMessage = 'El formulario está deshabilitado en esta versión. Podés escribirme por correo.';

export async function getPortfolioData(signal) {
  if (isStaticSite()) return (await import('../portfolioData')).default;

  const res = await fetch('/api/portfolio', {
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000)
  });
  if (res.status === 404) throw new Error('PORTFOLIO_NOT_CONFIGURED');
  if (!res.ok) throw new Error('No se pudo consultar el portfolio.');

  const data = await res.json();
  if (!data?.social_links || !Array.isArray(data.skills) ||
      !Array.isArray(data.experience) || !Array.isArray(data.education) ||
      !Array.isArray(data.projects) ||
      !data.projects.every(isProject)) {
    throw new Error('La respuesta del portfolio está incompleta.');
  }
  return data;
}

export async function submitContactForm(payload) {
  if (isStaticSite()) return { success: false, message: disabledMessage };

  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000)
    });
    const result = await res.json();
    if (res.ok && result?.success === true) {
      return { success: true, message: 'Mensaje enviado correctamente.' };
    }
  } catch {
    // Una interrupción puede ocurrir después de que el servidor reciba el mensaje.
  }
  return {
    success: false,
    message: 'No pudimos confirmar el envío. Conservamos tu mensaje para que puedas volver a intentarlo.'
  };
}
