import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Navigation } from "lucide-react";

// Fix Leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

interface MapaRaioEntregaProps {
  lat: number;
  lng: number;
  raioKm: number;
  primaryColor?: string;
  onLocationChange: (lat: number, lng: number) => void;
  onRaioChange: (raio: number) => void;
}

function DraggableMarker({ position, onDrag }: { position: [number, number]; onDrag: (lat: number, lng: number) => void }) {
  const markerRef = useRef<any>(null);

  useMapEvents({
    click(e) {
      onDrag(e.latlng.lat, e.latlng.lng);
    },
  });

  return (
    <Marker
      position={position}
      draggable
      ref={markerRef}
      eventHandlers={{
        dragend() {
          const marker = markerRef.current;
          if (marker) {
            const pos = marker.getLatLng();
            onDrag(pos.lat, pos.lng);
          }
        },
      }}
    />
  );
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng]);
  return null;
}

export default function MapaRaioEntrega({
  lat, lng, raioKm, primaryColor = "#10b981", onLocationChange, onRaioChange
}: MapaRaioEntregaProps) {
  const [locating, setLocating] = useState(false);

  const handleGeolocate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onLocationChange(pos.coords.latitude, pos.coords.longitude);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-slate-500">
          Clique no mapa ou arraste o marcador para definir a localização da loja
        </p>
        <button
          type="button"
          onClick={handleGeolocate}
          disabled={locating}
          className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all hover:opacity-80"
          style={{ backgroundColor: primaryColor + "15", color: primaryColor }}
        >
          <Navigation className="h-3 w-3" />
          {locating ? "Localizando..." : "Usar minha localização"}
        </button>
      </div>

      <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm" style={{ height: 300 }}>
        <MapContainer
          center={[lat, lng]}
          zoom={13}
          style={{ height: "100%", width: "100%" }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <DraggableMarker position={[lat, lng]} onDrag={onLocationChange} />
          <Circle
            center={[lat, lng]}
            radius={raioKm * 1000}
            pathOptions={{
              color: primaryColor,
              fillColor: primaryColor,
              fillOpacity: 0.1,
              weight: 2,
            }}
          />
          <RecenterMap lat={lat} lng={lng} />
        </MapContainer>
      </div>

      <div className="flex items-center gap-4">
        <label className="text-xs font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">
          Raio: {raioKm} km
        </label>
        <input
          type="range"
          min="1"
          max="30"
          step="0.5"
          value={raioKm}
          onChange={e => onRaioChange(parseFloat(e.target.value))}
          className="flex-1 h-2 rounded-lg appearance-none cursor-pointer"
          style={{ accentColor: primaryColor }}
        />
      </div>
    </div>
  );
}
