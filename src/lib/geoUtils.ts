/**
 * Calcula a distância entre dois pontos usando a fórmula de Haversine
 */
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Raio da Terra em KM
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Verifica se um ponto está dentro de um polígono (Algoritmo de Ray Casting)
 */
export function isPointInPolygon(lat: number, lng: number, points: { lat: number, lng: number }[]): boolean {
  let isInside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const xi = points[i].lat, yi = points[i].lng;
    const xj = points[j].lat, yj = points[j].lng;
    
    const intersect = ((yi > lng) !== (yj > lng)) &&
        (lat < (xj - xi) * (lng - yi) / (yj - yi) + xi);
    if (intersect) isInside = !isInside;
  }
  return isInside;
}

/**
 * Geocodifica um endereço usando OpenStreetMap (Nominatim)
 */
export async function geocodeAddress(address: string): Promise<{ lat: number, lng: number, neighborhood?: string } | null> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&addressdetails=1`);
    const data = await res.json();
    if (data && data[0]) {
      const details = data[0].address;
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
        neighborhood: details.suburb || details.neighbourhood || details.city_district
      };
    }
  } catch (e) {
    console.error("Erro na geocodificação:", e);
  }
  return null;
}
