import { MapContainer, TileLayer, Marker, Popup, Circle, Polygon, useMapEvents } from 'react-leaflet';
import { useState } from 'react';
import L from 'leaflet';
import { Button } from './ui/button';
import { Trash2, MousePointer2, Circle as CircleIcon, Hexagon, Plus, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from './ui/input';

// Fix for default marker icon in Leaflet + React
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

interface Point {
    lat: number;
    lng: number;
}

export interface ZonaEntrega {
  id: string;
  nome: string;
  tipo: 'raio' | 'poligono';
  centro?: Point;
  raioKm?: number;
  pontos?: Point[];
  taxa: number;
}

interface ZoneMapperProps {
    center: [number, number];
    zones: ZonaEntrega[];
    onChange: (zones: ZonaEntrega[]) => void;
}

export default function ZoneMapper({ center, zones, onChange }: ZoneMapperProps) {
    const [mode, setMode] = useState<'view' | 'add-raio' | 'add-poligono'>('view');
    const [tempPoints, setTempPoints] = useState<Point[]>([]);

    function MapEvents() {
        useMapEvents({
            click(e) {
                if (mode === 'add-raio') {
                    const newZone: ZonaEntrega = {
                        id: crypto.randomUUID(),
                        nome: `Novo Raio ${zones.length + 1}`,
                        tipo: 'raio',
                        centro: { lat: e.latlng.lat, lng: e.latlng.lng },
                        raioKm: 5,
                        taxa: 0
                    };
                    onChange([...zones, newZone]);
                    setMode('view');
                } else if (mode === 'add-poligono') {
                    setTempPoints([...tempPoints, { lat: e.latlng.lat, lng: e.latlng.lng }]);
                }
            },
        });
        return null;
    }

    const finishPolygon = () => {
        if (tempPoints.length < 3) return;
        const newZone: ZonaEntrega = {
            id: crypto.randomUUID(),
            nome: `Nova Região ${zones.length + 1}`,
            tipo: 'poligono',
            pontos: tempPoints,
            taxa: 0
        };
        onChange([...zones, newZone]);
        setTempPoints([]);
        setMode('view');
    };

    const removeZone = (id: string) => {
        onChange(zones.filter(z => z.id !== id));
    };

    const updateZone = (id: string, data: Partial<ZonaEntrega>) => {
        onChange(zones.map(z => z.id === id ? { ...z, ...data } : z));
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 mb-2 p-2 bg-slate-50 rounded-2xl border border-slate-100">
                <Button 
                    size="sm" variant={mode === 'view' ? 'secondary' : 'ghost'}
                    onClick={() => { setMode('view'); setTempPoints([]); }}
                    className={cn("rounded-xl h-10 font-bold", mode === 'view' && "bg-white shadow-sm")}
                >
                    <MousePointer2 className="h-4 w-4 mr-2" /> Selecionar
                </Button>
                <Button 
                    size="sm" variant={mode === 'add-raio' ? 'secondary' : 'ghost'}
                    onClick={() => { setMode('add-raio'); setTempPoints([]); }}
                    className={cn("rounded-xl h-10 font-bold", mode === 'add-raio' && "bg-white shadow-sm")}
                >
                    <CircleIcon className="h-4 w-4 mr-2" /> Novo Raio
                </Button>
                <Button 
                    size="sm" variant={mode === 'add-poligono' ? 'secondary' : 'ghost'}
                    onClick={() => { setMode('add-poligono'); setTempPoints([]); }}
                    className={cn("rounded-xl h-10 font-bold", mode === 'add-poligono' && "bg-white shadow-sm")}
                >
                    <Hexagon className="h-4 w-4 mr-2" /> Nova Região
                </Button>
                {mode === 'add-poligono' && tempPoints.length >= 3 && (
                    <Button size="sm" className="bg-success hover:bg-success/90 text-white rounded-xl h-10 font-bold" onClick={finishPolygon}>
                        <Plus className="h-4 w-4 mr-2" /> Finalizar Região
                    </Button>
                )}
            </div>

            <div className="h-[450px] w-full rounded-3xl overflow-hidden border-2 border-slate-100 shadow-sm relative group">
                <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <MapEvents />
                    
                    <Marker position={center}>
                      <Popup>Loja</Popup>
                    </Marker>

                    {/* Render existing zones */}
                    {zones.map(z => (
                        <div key={z.id}>
                            {z.tipo === 'raio' && z.centro && (
                                <Circle 
                                    center={[z.centro.lat, z.centro.lng]} 
                                    radius={(z.raioKm || 0) * 1000}
                                    pathOptions={{ color: 'hsl(var(--primary))', fillColor: 'hsl(var(--primary))', fillOpacity: 0.2 }}
                                >
                                    <Popup className="zone-popup">
                                        <div className="p-3 space-y-3 min-w-[200px]">
                                            <div className="space-y-1">
                                              <Label className="text-[10px] uppercase font-black text-slate-400">Nome da Zona</Label>
                                              <Input value={z.nome} onChange={e => updateZone(z.id, { nome: e.target.value })} className="h-8 text-xs font-bold" />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                              <div className="space-y-1">
                                                <Label className="text-[10px] uppercase font-black text-slate-400">Raio (KM)</Label>
                                                <Input type="number" step="0.5" value={z.raioKm} onChange={e => updateZone(z.id, { raioKm: parseFloat(e.target.value) || 0 })} className="h-8 text-xs font-bold" />
                                              </div>
                                              <div className="space-y-1">
                                                <Label className="text-[10px] uppercase font-black text-slate-400">Taxa R$</Label>
                                                <Input type="number" value={z.taxa} onChange={e => updateZone(z.id, { taxa: parseFloat(e.target.value) || 0 })} className="h-8 text-xs font-bold" />
                                              </div>
                                            </div>
                                            <Button size="sm" variant="destructive" className="w-full h-8 rounded-lg text-[10px] font-black uppercase" onClick={() => removeZone(z.id)}>
                                                <Trash2 className="h-3 w-3 mr-2" /> Remover Zona
                                            </Button>
                                        </div>
                                    </Popup>
                                </Circle>
                            )}
                            {z.tipo === 'poligono' && z.pontos && (
                                <Polygon 
                                    positions={z.pontos.map(p => [p.lat, p.lng] as [number, number])}
                                    pathOptions={{ color: 'hsl(var(--accent))', fillColor: 'hsl(var(--accent))', fillOpacity: 0.2 }}
                                >
                                    <Popup className="zone-popup">
                                        <div className="p-3 space-y-3 min-w-[200px]">
                                            <div className="space-y-1">
                                              <Label className="text-[10px] uppercase font-black text-slate-400">Nome da Região</Label>
                                              <Input value={z.nome} onChange={e => updateZone(z.id, { nome: e.target.value })} className="h-8 text-xs font-bold" />
                                            </div>
                                            <div className="space-y-1">
                                              <Label className="text-[10px] uppercase font-black text-slate-400">Taxa R$</Label>
                                              <Input type="number" value={z.taxa} onChange={e => updateZone(z.id, { taxa: parseFloat(e.target.value) || 0 })} className="h-8 text-xs font-bold" />
                                            </div>
                                            <Button size="sm" variant="destructive" className="w-full h-8 rounded-lg text-[10px] font-black uppercase" onClick={() => removeZone(z.id)}>
                                                <Trash2 className="h-3 w-3 mr-2" /> Remover Região
                                            </Button>
                                        </div>
                                    </Popup>
                                </Polygon>
                            )}
                        </div>
                    ))}

                    {/* Render current drawing polygon */}
                    {tempPoints.length > 0 && (
                        <Polygon positions={tempPoints.map(p => [p.lat, p.lng])} pathOptions={{ color: 'red', dashArray: '5, 5' }} />
                    )}
                    {tempPoints.map((p, i) => (
                        <Marker key={i} position={[p.lat, p.lng]} />
                    ))}
                </MapContainer>
                
                {mode !== 'view' && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] bg-slate-900/90 backdrop-blur-md text-white px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-2xl border border-white/20 animate-in fade-in zoom-in duration-300">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-2 bg-red-500 rounded-full animate-ping" />
                          {mode === 'add-raio' ? 'Clique no mapa para definir o centro do raio' : 'Clique para adicionar pontos. Mínimo 3 pontos.'}
                        </div>
                    </div>
                )}
            </div>
            
            <div className="bg-slate-50 p-4 rounded-3xl border border-slate-100 flex items-center gap-3">
               <div className="h-10 w-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary shrink-0">
                 <MapPin className="h-5 w-5" />
               </div>
               <div>
                 <p className="text-xs font-bold text-slate-700">Dica do Precifica</p>
                 <p className="text-[10px] text-slate-500">Você pode criar várias zonas. O sistema aplicará a taxa da primeira zona que o endereço do cliente estiver dentro.</p>
               </div>
            </div>
        </div>
    );
}

function Label({ children, className }: { children: React.ReactNode, className?: string }) {
  return <label className={cn("text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70", className)}>{children}</label>;
}
