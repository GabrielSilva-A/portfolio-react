// Pure transition planner. Evidence must come from trusted server-side adapters,
// never from HTTP input. Persistence and cross-instance locking are separate.
function conflict() {
  return Object.assign(new Error('Invalid document transition'), {code:'RESOURCE_CONFLICT'});
}
function planTransition(document, event, evidence = {}) {
  const {estado, operacion_pendiente} = document;
  const loading = estado === 'CARGA_PENDIENTE' || (estado === 'ERROR_RECUPERABLE' && operacion_pendiente === 'CARGA');
  const deleting = estado === 'ELIMINACION_PENDIENTE' || (estado === 'ERROR_RECUPERABLE' && operacion_pendiente === 'ELIMINACION');
  const patch = (estado, operacion_pendiente) => ({action:'update',patch:{estado,operacion_pendiente,visible:false}});
  switch(event) {
    case 'VERIFY_UPLOAD':
      if (loading && evidence.sha256 === document.hash_sha256 &&
          /^[0-9a-f]{64}$/.test(document.hash_sha256 ?? '') &&
          evidence.sizeBytes === document.tamano_bytes && evidence.mimeType === document.mime_type &&
          evidence.path === document.ruta_storage && evidence.settled === true)
        return patch('DISPONIBLE',null);
      break;
    case 'REQUEST_DELETE':
      if (estado === 'DISPONIBLE') return patch('ELIMINACION_PENDIENTE','ELIMINACION');
      break;
    case 'MARK_UNCERTAIN':
      if (loading || deleting) return patch('ERROR_RECUPERABLE',loading?'CARGA':'ELIMINACION');
      break;
    case 'CONFIRM_ABSENCE':
      if ((loading || deleting) && evidence.absent === true && evidence.settled === true &&
          evidence.path === document.ruta_storage) return {action:'delete'};
      break;
  }
  throw conflict();
}
module.exports = {planTransition};
