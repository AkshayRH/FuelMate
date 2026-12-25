/* ============================================================
   map.js - OpenStreetMap (Leaflet) integration via Flask API
   ============================================================ */

(function () {
    const mapEl = document.getElementById("osmMap");
    const statusEl = document.getElementById("mapStatus");
    const pickOriginBtn = document.getElementById("pickOriginBtn");
    const pickDestBtn = document.getElementById("pickDestBtn");
    const originInput = document.getElementById("Origin");
    const destInput = document.getElementById("destination");
    if (!mapEl || typeof L === "undefined") return;

    const DEFAULT_CENTER = [20.5937, 78.9629];
    const DEFAULT_ZOOM = 4;

    const map = L.map(mapEl, { zoomControl: true, attributionControl: false }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
    }).addTo(map);

    const routeLayer = L.layerGroup().addTo(map);
    const pickLayer = L.layerGroup().addTo(map);

    requestAnimationFrame(function () {
        map.invalidateSize();
    });
    window.addEventListener("resize", function () {
        map.invalidateSize();
    });
    let pickMode = null; // "origin" | "destination" | null
    let pickedOriginMarker = null;
    let pickedDestMarker = null;

    function setPickMode(mode) {
        pickMode = pickMode === mode ? null : mode;
        mapEl.classList.toggle("map-picking", Boolean(pickMode));
        if (pickOriginBtn) pickOriginBtn.classList.toggle("map-pick-btn--active", pickMode === "origin");
        if (pickDestBtn) pickDestBtn.classList.toggle("map-pick-btn--active", pickMode === "destination");

        if (pickMode === "origin") {
            setStatus("Click on the map to set Origin");
        } else if (pickMode === "destination") {
            setStatus("Click on the map to set Destination");
        }
    }

    if (pickOriginBtn) {
        pickOriginBtn.addEventListener("click", function () {
            setPickMode("origin");
        });
    }
    if (pickDestBtn) {
        pickDestBtn.addEventListener("click", function () {
            setPickMode("destination");
        });
    }

    if (originInput) {
        originInput.addEventListener("input", function () {
            delete originInput.dataset.lat;
            delete originInput.dataset.lon;
        });
    }
    if (destInput) {
        destInput.addEventListener("input", function () {
            delete destInput.dataset.lat;
            delete destInput.dataset.lon;
        });
    }

    map.on("click", async function (e) {
        if (!pickMode) return;
        const activeMode = pickMode;
        const lat = e.latlng.lat;
        const lon = e.latlng.lng;
        setPickMode(null);

        const targetInput = activeMode === "origin" ? originInput : destInput;
        const label = activeMode === "origin" ? "Origin" : "Destination";

        if (activeMode === "origin") {
            if (pickedOriginMarker) pickLayer.removeLayer(pickedOriginMarker);
            pickedOriginMarker = L.marker([lat, lon]).addTo(pickLayer).bindPopup("Origin (selected)");
        } else {
            if (pickedDestMarker) pickLayer.removeLayer(pickedDestMarker);
            pickedDestMarker = L.marker([lat, lon]).addTo(pickLayer).bindPopup("Destination (selected)");
        }

        setStatus("Resolving " + label.toLowerCase() + "...");
        let resolvedName = lat.toFixed(4) + ", " + lon.toFixed(4);
        try {
            const resp = await fetch("/api/reverse?lat=" + encodeURIComponent(lat) + "&lon=" + encodeURIComponent(lon));
            const data = await resp.json();
            if (resp.ok && data.name) {
                resolvedName = data.name;
            }
        } catch (err) {
            /* Keep coordinate fallback */
        }

        if (targetInput) {
            targetInput.value = resolvedName;
            targetInput.dataset.lat = String(lat);
            targetInput.dataset.lon = String(lon);
            targetInput.dispatchEvent(new Event("input"));
            targetInput.dataset.lat = String(lat);
            targetInput.dataset.lon = String(lon);
        }
        setStatus(label + " set: " + resolvedName);

        const hasOrigin = originInput && originInput.value.trim() !== "";
        const hasDest = destInput && destInput.value.trim() !== "";
        if (hasOrigin && hasDest) {
            const calcBtn = document.getElementById("calculateBtn");
            if (calcBtn) {
                calcBtn.click();
            }
        }
    });

    function setStatus(text) {
        if (statusEl) {
            statusEl.textContent = text;
        }
    }

    function renderRoute(from, to, data) {
        routeLayer.clearLayers();
        pickLayer.clearLayers();
        pickedOriginMarker = null;
        pickedDestMarker = null;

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
        setPickMode(null);
        routeLayer.clearLayers();
        pickLayer.clearLayers();
        pickedOriginMarker = null;
        pickedDestMarker = null;
        if (originInput) {
            delete originInput.dataset.lat;
            delete originInput.dataset.lon;
        }
        if (destInput) {
            delete destInput.dataset.lat;
            delete destInput.dataset.lon;
        }
        map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
        setStatus("Enter origin & destination to view route");
    });
})();
