/* ============================================================
   map.js - OpenStreetMap (Leaflet) integration via Flask API
   ============================================================ */

(function () {
    const mapEl = document.getElementById("osmMap");
    const statusEl = document.getElementById("mapStatus");
    if (!mapEl || typeof L === "undefined") return;

    const DEFAULT_CENTER = [20.5937, 78.9629];
    const DEFAULT_ZOOM = 4;

    const map = L.map(mapEl, { zoomControl: true }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
    }).addTo(map);

    const routeLayer = L.layerGroup().addTo(map);

    function setStatus(text) {
        if (statusEl) {
            statusEl.textContent = text;
        }
    }

    function renderRoute(from, to, data) {
        routeLayer.clearLayers();

        const originLatLng = [data.origin.lat, data.origin.lon];
        const destLatLng = [data.destination.lat, data.destination.lon];

        L.marker(originLatLng).addTo(routeLayer).bindPopup("Origin: " + from);
        L.marker(destLatLng).addTo(routeLayer).bindPopup("Destination: " + to);

        const polyline = L.polyline(data.route, {
            color: "#194653",
            weight: 4,
            opacity: 0.9
        }).addTo(routeLayer);

        map.fitBounds(polyline.getBounds(), { padding: [24, 24] });

        if (data.distance_km !== null && data.distance_km !== undefined) {
            setStatus(from + " -> " + to + " (Road: " + data.distance_km + " km)");
        } else {
            setStatus(from + " -> " + to);
        }
    }

    async function plotRoute(from, to, preloadedData) {
        if (!from || !to) return;
        if (preloadedData && preloadedData.origin && preloadedData.destination) {
            renderRoute(from, to, preloadedData);
            return;
        }
        setStatus("Loading route...");

        try {
            const url = "/api/route?origin=" + encodeURIComponent(from) +
                "&destination=" + encodeURIComponent(to);
            const response = await fetch(url);
            const data = await response.json();

            if (!response.ok) {
                setStatus(data.error || "Unable to load route.");
                return;
            }

            renderRoute(from, to, data);
        } catch (err) {
            setStatus("Map unavailable (start Flask server on port 8000).");
        }
    }

    document.addEventListener("fuelCalculated", function (event) {
        const data = event.detail;
        if (!data) return;
        map.invalidateSize();
        plotRoute(data.from, data.to, data.routeData);
    });

    document.addEventListener("fuelReset", function () {
        routeLayer.clearLayers();
        map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
        setStatus("Enter origin & destination to view route");
    });
})();
