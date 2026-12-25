import math
from flask import Flask, jsonify, render_template, request
import requests

app = Flask(__name__)

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
OSRM_URL = "https://router.project-osrm.org/route/v1/driving"
HEADERS = {"User-Agent": "FuelMate/1.0 (OpenStreetMap Integration)"}


def haversine_km(lat1, lon1, lat2, lon2):
    """Fallback straight-line distance in km if OSRM is unavailable."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def geocode_place(query):
    """Geocode a place name using OpenStreetMap Nominatim API."""
    resp = requests.get(
        NOMINATIM_URL,
        params={"q": query, "format": "json", "limit": 1, "addressdetails": 1},
        headers=HEADERS,
        timeout=8,
    )
    resp.raise_for_status()
    results = resp.json()
    if not results:
        return None
    top = results[0]
    address = top.get("address", {})
    return {
        "lat": float(top["lat"]),
        "lon": float(top["lon"]),
        "name": top.get("display_name", query),
        "country": address.get("country", ""),
        "country_code": address.get("country_code", "").lower(),
    }


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/reverse")
def reverse_geocode():
    lat = request.args.get("lat", "").strip()
    lon = request.args.get("lon", "").strip()
    if not lat or not lon:
        return jsonify({"error": "lat and lon are required."}), 400

    try:
        resp = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": lat, "lon": lon, "format": "json", "addressdetails": 1},
            headers=HEADERS,
            timeout=8,
        )
        resp.raise_for_status()
        data = resp.json()
        address = data.get("address", {})
        place = (
            address.get("city")
            or address.get("town")
            or address.get("village")
            or address.get("suburb")
            or address.get("county")
            or address.get("state")
        )
        state = address.get("state", "")
        if place and state and place != state:
            label = f"{place}, {state}"
        else:
            label = place or data.get("display_name") or f"{float(lat):.4f}, {float(lon):.4f}"

        return jsonify({"name": label, "lat": float(lat), "lon": float(lon)})
    except requests.RequestException:
        return jsonify(
            {"name": f"{float(lat):.4f}, {float(lon):.4f}", "lat": float(lat), "lon": float(lon)}
        )


@app.route("/api/route")
def get_route():
    origin_q = request.args.get("origin", "").strip()
    dest_q = request.args.get("destination", "").strip()
    origin_lat = request.args.get("origin_lat", "").strip()
    origin_lon = request.args.get("origin_lon", "").strip()
    dest_lat = request.args.get("dest_lat", "").strip()
    dest_lon = request.args.get("dest_lon", "").strip()

    if (not origin_q and not (origin_lat and origin_lon)) or (not dest_q and not (dest_lat and dest_lon)):
        return jsonify({"error": "Origin and destination are required."}), 400

    try:
        if origin_lat and origin_lon:
            origin_loc = {"lat": float(origin_lat), "lon": float(origin_lon), "name": origin_q or "Origin"}
        else:
            origin_loc = geocode_place(origin_q)
            if not origin_loc:
                return jsonify({"error": f"Could not find location: {origin_q}"}), 404

        if dest_lat and dest_lon:
            dest_loc = {"lat": float(dest_lat), "lon": float(dest_lon), "name": dest_q or "Destination"}
        else:
            dest_loc = geocode_place(dest_q)
            if not dest_loc:
                return jsonify({"error": f"Could not find location: {dest_q}"}), 404

        route_coords = [
            [origin_loc["lat"], origin_loc["lon"]],
            [dest_loc["lat"], dest_loc["lon"]],
        ]
        distance_km = None
        duration_min = None

        try:
            coords_str = (
                f"{origin_loc['lon']},{origin_loc['lat']};"
                f"{dest_loc['lon']},{dest_loc['lat']}"
            )
            osrm_resp = requests.get(
                f"{OSRM_URL}/{coords_str}",
                params={"overview": "full", "geometries": "geojson"},
                headers=HEADERS,
                timeout=8,
            )
            osrm_resp.raise_for_status()
            osrm_data = osrm_resp.json()
            if osrm_data.get("routes"):
                best = osrm_data["routes"][0]
                distance_km = round(best["distance"] / 1000, 2)
                if best.get("duration") is not None:
                    duration_min = round(best["duration"] / 60)
                # GeoJSON uses [lon, lat]; Leaflet expects [lat, lon]
                route_coords = [
                    [pt[1], pt[0]] for pt in best["geometry"]["coordinates"]
                ]
        except requests.RequestException:
            distance_km = haversine_km(
                origin_loc["lat"], origin_loc["lon"],
                dest_loc["lat"], dest_loc["lon"],
            )
            duration_min = round((distance_km / 50) * 60)

        different_country = bool(
            origin_loc.get("country_code")
            and dest_loc.get("country_code")
            and origin_loc["country_code"] != dest_loc["country_code"]
        )

        return jsonify(
            {
                "origin": origin_loc,
                "destination": dest_loc,
                "route": route_coords,
                "distance_km": distance_km,
                "duration_min": duration_min,
                "different_country": different_country,
            }
        )
    except requests.RequestException as exc:
        return jsonify({"error": f"Map service error: {exc}"}), 502


if __name__ == "__main__":
    app.run(debug=True, port=8000)
