import { Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";
import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { MapContext } from "./MapContext";
import MapsProvider from "../MapsProvider/MapsProvider";
import MapUnavailable from "../MapUnavailable/MapUnavailable";
import { Marker, MarkerClusterer } from "@googlemaps/markerclusterer";

type MapProps = {
  mapId: string;
  clusterMarkers: boolean;
  defaultCenter?: google.maps.LatLngLiteral;
  defaultZoom?: number;
  // Called whenever the map stops moving
  onIdle?: (map: google.maps.Map) => void;
  children: ReactNode
}

export default function Map({ children, ...props }: MapProps) {
  return (
    <MapsProvider fallback={<MapUnavailable />}>
      <MapWithApiKeyProvided {...props}>{children}</MapWithApiKeyProvided>
    </MapsProvider>
  )
}

function MapWithApiKeyProvided({ mapId, clusterMarkers, defaultCenter, defaultZoom, onIdle, children }: MapProps) {
  const [markers, setMarkers] = useState<{ [key: string]: Marker }>({});

  const setMarkerRef = useCallback((marker: Marker | null, key: string) => {
    setMarkers(markers => {
      if ((marker && markers[key]) || (!marker && !markers[key]))
        return markers;

      if (marker) {
        return { ...markers, [key]: marker };
      } else {
        const { [key]: _, ...newMarkers } = markers;

        return newMarkers;
      }
    });
  }, []);

  const map = useMap();
  const clusterer = useMemo(() => map && clusterMarkers ? new MarkerClusterer({ map }) : null, [clusterMarkers, map]);
  useEffect(() => {
    if (clusterer) {
      clusterer.clearMarkers();
      clusterer.addMarkers(Object.values(markers));
    }
  }, [clusterer, markers]);

  return (
    <GoogleMap mapId={mapId} style={{ width: '100%', height: '100%' }} defaultCenter={defaultCenter ?? { lat: 0, lng: 0 }} defaultZoom={defaultZoom ?? 3} maxZoom={15} onIdle={onIdle && ((e) => onIdle(e.map))}>
      <MapContext value={{ markers, setMarkerRef }}>
        {children}
      </MapContext>
    </GoogleMap>
  )
}