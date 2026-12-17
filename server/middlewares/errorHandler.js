function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);

  const responses = {
    VALIDATION_FAILED: [422, 'Datos inválidos.'],
    RESOURCE_CONFLICT: [409, 'La operación entra en conflicto con los datos existentes.'],
    RESOURCE_NOT_FOUND: [404, 'Recurso no encontrado.'],
    AUTH_INVALID_INPUT: [400, 'Solicitud inválida.'],
    AUTH_UNAVAILABLE: [503, 'Servicio de autenticación no disponible.'],
    AUTH_CONFIGURATION: [500, 'Ocurrió un error interno.'],
    AUTH_RATE_LIMIT: [429, 'Demasiadas solicitudes. Intenta nuevamente más tarde.'],
    AUTH_REQUIRED: [401, 'Autenticación requerida.'],
    ACCESS_DENIED: [403, 'Acceso prohibido.'],
    DATABASE_FAILURE: [500, 'Ocurrió un error interno.'],
    CONTACT_REQUIRED: [400, 'Completa los campos obligatorios.'],
    PORTFOLIO_NOT_FOUND: [404, 'No se encontró el perfil del portfolio.'],
    PORTFOLIO_READ: [500, 'No se pudo cargar el portfolio en este momento.'],
    CONTACT_DELIVERY: [500, 'No se pudo enviar el mensaje en este momento. Intenta nuevamente.']
  };
  const response = Object.hasOwn(responses, error.code) ? responses[error.code] : null;
  const [status, message] = response || (
    error.type === 'entity.parse.failed'
      ? [400, 'Solicitud inválida.']
      : error.type === 'entity.too.large'
        ? [413, 'Solicitud demasiado grande.']
        : [500, 'Ocurrió un error interno.']
  );
  if (status >= 500) console.error('API error:', response ? error.code : 'UNEXPECTED');
  return res.status(status).json({ success: false, message, ...(error.code === 'VALIDATION_FAILED' && Array.isArray(error.details) ? { details: error.details } : {}) });
}

module.exports = errorHandler;
