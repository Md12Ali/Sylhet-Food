"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Polyline, useMap, useMapEvents } from "react-leaflet";
import { useEffect } from "react";

// OpenStreetMap tiles — no API key or per-request billing. Respect the OSM tile usage policy;
// for high traffic switch to a commercial tile provider via NEXT_PUBLIC_TILE_URL.
const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL ?? "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const pin = (emoji: string, bg: string) =>
  L.divIcon({
    className: "",
    html: `<div style="background:${bg};width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:grid;place-items:center;box-shadow:0 4px 12px rgba(0,0,0,.25);border:2px solid #fff"><span style="transform:rotate(45deg);font-size:17px">${emoji}</span></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
  });

const ICONS = { home: pin("🏠", "#05964f"), shop: pin("🍽️", "#f98b0b"), rider: pin("🛵", "#0f1a14") };

function ClickToMove({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
}

export function PickerMap({ lat, lng, onChange }: { lat: number; lng: number; onChange: (lat: number, lng: number) => void }) {
  return (
    <MapContainer center={[lat, lng]} zoom={16} className="h-64 w-full" scrollWheelZoom={false}>
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      <Marker
        position={[lat, lng]}
        icon={ICONS.home}
        draggable
        eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onChange(p.lat, p.lng); } }}
      />
      <ClickToMove onPick={onChange} />
      <Recenter lat={lat} lng={lng} />
    </MapContainer>
  );
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

export function TrackingMap({
  restaurant,
  customer,
  rider,
}: {
  restaurant: { lat: number; lng: number };
  customer: { lat: number; lng: number } | null;
  rider: { lat: number; lng: number } | null;
}) {
  const points: [number, number][] = [[restaurant.lat, restaurant.lng]];
  if (customer) points.push([customer.lat, customer.lng]);
  if (rider) points.push([rider.lat, rider.lng]);
  return (
    <MapContainer center={[restaurant.lat, restaurant.lng]} zoom={14} className="h-72 w-full" scrollWheelZoom={false}>
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      <Marker position={[restaurant.lat, restaurant.lng]} icon={ICONS.shop} />
      {customer && <Marker position={[customer.lat, customer.lng]} icon={ICONS.home} />}
      {rider && <Marker position={[rider.lat, rider.lng]} icon={ICONS.rider} />}
      {rider && customer && <Polyline positions={[[rider.lat, rider.lng], [customer.lat, customer.lng]]} pathOptions={{ color: "#05964f", dashArray: "6 8" }} />}
      <FitBounds points={points} />
    </MapContainer>
  );
}
