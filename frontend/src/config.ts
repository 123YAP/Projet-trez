// Configuration de l'application

// Détecte automatiquement l'URL de l'API
function getApiBaseUrl(): string {
  const hostname = window.location.hostname.trim();
  
  // En développement local, utiliser localhost
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:8000';
  }
  
  // En mode LAN, utiliser la même IP que le frontend mais sur le port 8000
  return `http://${hostname}:8000`;
}

export const API_BASE = getApiBaseUrl();

// Log pour debug
console.log('API_BASE configuré:', API_BASE);

export default {
  API_BASE,
};
