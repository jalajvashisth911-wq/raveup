import { useEffect, useState } from "react";
import { Marker, useMap } from "react-leaflet";
import { eventIcon, selectedEventIcon, clusterIcon } from "@/components/map/venueIcons";

// Markers closer together than this on screen are drawn as one cluster, so a
// busy night in the city stays readable instead of stacking pins on top of each
// other. Tapping a cluster zooms into it; tapping a single marker selects the
// event, which opens its preview.
const GRID_PX = 64;
const MAX_CLUSTER_ZOOM = 16;

export default function MapClusterLayer({ events, selectedId, onSelect }) {
  const map = useMap();
  const [clusters, setClusters] = useState([]);

  useEffect(() => {
    const build = () => {
      const zoom = map.getZoom();
      const groups = [];

      for (const event of events) {
        if (typeof event.lat !== "number" || typeof event.lng !== "number") continue;
        const point = map.project([event.lat, event.lng], zoom);
        const hit = groups.find(
          (group) => Math.abs(group.x - point.x) < GRID_PX && Math.abs(group.y - point.y) < GRID_PX
        );
        if (hit) {
          hit.items.push(event);
          // Keep the cluster centred on everything it holds.
          hit.x = (hit.x * (hit.items.length - 1) + point.x) / hit.items.length;
          hit.y = (hit.y * (hit.items.length - 1) + point.y) / hit.items.length;
        } else {
          groups.push({ x: point.x, y: point.y, items: [event] });
        }
      }

      setClusters(
        groups.map((group) => {
          if (group.items.length === 1) {
            const only = group.items[0];
            return { id: only.id, items: group.items, position: [only.lat, only.lng] };
          }
          const center = map.unproject([group.x, group.y], zoom);
          return {
            id: group.items
              .map((item) => item.id)
              .sort()
              .join("|"),
            items: group.items,
            position: [center.lat, center.lng],
          };
        })
      );
    };

    build();
    map.on("zoomend", build);
    map.on("moveend", build);
    return () => {
      map.off("zoomend", build);
      map.off("moveend", build);
    };
  }, [map, events]);

  // A selected event always comes into view, whether it was chosen on the map
  // or from elsewhere on the page.
  useEffect(() => {
    const selected = events.find((event) => event.id === selectedId);
    if (!selected || typeof selected.lat !== "number" || typeof selected.lng !== "number") return;
    map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 15), { duration: 0.8 });
  }, [selectedId, events, map]);

  return (
    <>
      {clusters.map((cluster) =>
        cluster.items.length > 1 ? (
          <Marker
            key={cluster.id}
            position={cluster.position}
            icon={clusterIcon(cluster.items.length)}
            eventHandlers={{
              click: () =>
                map.flyTo(cluster.position, Math.min(map.getZoom() + 2, MAX_CLUSTER_ZOOM), { duration: 0.6 }),
            }}
          />
        ) : (
          <Marker
            key={cluster.id}
            position={cluster.position}
            icon={cluster.items[0].id === selectedId ? selectedEventIcon : eventIcon}
            zIndexOffset={cluster.items[0].id === selectedId ? 1000 : 0}
            eventHandlers={{ click: () => onSelect?.(cluster.items[0]) }}
          />
        )
      )}
    </>
  );
}