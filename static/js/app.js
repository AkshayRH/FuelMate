/* ============================================================
   app.js – Core calculation logic (IDs unchanged)
   ============================================================ */

const calculateBtn = document.getElementById("calculateBtn");
const origin = document.getElementById("Origin");
const destination = document.getElementById("destination");
const fuelprice = document.getElementById("fuelprice");
const vehicleType = document.getElementById("vehicleType");
const vehicleModel = document.getElementById("vehicleModel");
const result = document.getElementById("result");

/* Vehicle data – easily extendable */
const vehicles = {
    bike: [
        { "name": "TVS Raider 125", "mileage": 56 },
        { "name": "Hero Xtreme 125R", "mileage": 66 },
        { "name": "Bajaj Pulsar N125", "mileage": 60 },
        { "name": "Hero Splendor Plus", "mileage": 70 },
        { "name": "Bajaj Platina 100", "mileage": 75 },
        { "name": "Honda SP 125", "mileage": 63 },
        { "name": "TVS Sport", "mileage": 70 },
        { "name": "Yamaha FZ-S Fi V4", "mileage": 48 },
        { "name": "Bajaj Pulsar NS200", "mileage": 36 },
        { "name": "TVS Apache RTR 160 4V", "mileage": 45 },
        { "name": "Royal Enfield Classic 350", "mileage": 35 },
        { "name": "Honda CB350RS", "mileage": 35 },
        { "name": "Royal Enfield Himalayan 450", "mileage": 30 },
        { "name": "TVS Apache RTR 310", "mileage": 30 }
    ],
    car: [
        { name: "Maruti Swift", mileage: 20 },
        { name: "Hyundai i20", mileage: 18 },
        { name: "Honda City", mileage: 17 },
        { name: "Tata Nexon", mileage: 16 }
    ],
    suv: [
        { name: "Mahindra Scorpio N", mileage: 14 },
        { name: "Toyota Fortuner", mileage: 12 },
        { name: "Hyundai Creta", mileage: 15 },
        { name: "Kia Seltos", mileage: 16 }
    ]
};

/* Populate vehicle model dropdown when type changes */
function populateModels(type) {
    if (!vehicleModel) return;
    vehicleModel.innerHTML = "<option value=''>Choose your vehicle</option>";
    const models = vehicles[(type || "").toLowerCase()] || [];
    models.forEach(function (model) {
        const option = document.createElement("option");
        option.value = model.name;
        option.textContent = model.name;
        option.dataset.mileage = model.mileage;
        vehicleModel.appendChild(option);
    });
}

const DEFAULT_FUEL_PRICE = 110;
let lastTrip = null;

function emitFuelCalculation(trip, type, modelName, fuel) {
    const models = vehicles[type] || [];
    const selectedModel = models.find(m => m.name === modelName);
    const mileage = selectedModel ? selectedModel.mileage : null;

    const fuelNeeded = mileage ? (trip.km / mileage).toFixed(2) : "N/A";
    const totalCost = mileage ? ((trip.km / mileage) * fuel).toFixed(2) : "N/A";

    document.dispatchEvent(new CustomEvent("fuelCalculated", {
        detail: {
            from: trip.from,
            to: trip.to,
            km: trip.km,
            fuel: fuel,
            type: type,
            modelName: modelName,
            mileage: mileage,
            fuelNeeded: fuelNeeded,
            totalCost: totalCost,
            durationMin: trip.durationMin,
            routeData: trip.routeData
        }
    }));
}

if (vehicleType) {
    populateModels(vehicleType.value);
    vehicleType.addEventListener("change", function () {
        populateModels(vehicleType.value);
        if (lastTrip && vehicleModel && vehicleModel.options.length > 1) {
            vehicleModel.selectedIndex = 1;
            const fuel = Number(fuelprice.value) > 0 ? Number(fuelprice.value) : DEFAULT_FUEL_PRICE;
            emitFuelCalculation(lastTrip, vehicleType.value, vehicleModel.value, fuel);
        }
    });
}

if (vehicleModel) {
    vehicleModel.addEventListener("change", function () {
        if (!lastTrip || !vehicleModel.value) return;
        const fuel = Number(fuelprice.value) > 0 ? Number(fuelprice.value) : DEFAULT_FUEL_PRICE;
        emitFuelCalculation(lastTrip, vehicleType.value, vehicleModel.value, fuel);
    });
}

document.addEventListener("fuelCalculated", function (event) {
    const d = event.detail;
    if (!d || !d.km) return;
    lastTrip = {
        from: d.from,
        to: d.to,
        km: d.km,
        durationMin: d.durationMin !== undefined ? d.durationMin : null,
        routeData: d.routeData || null
    };
});

document.addEventListener("fuelReset", function () {
    lastTrip = null;
});

/* Calculate on button click */
calculateBtn.addEventListener("click", async function () {
    const from = origin.value.trim();
    const to = destination.value.trim();
    const DEFAULT_FUEL_PRICE = 110;
    let km = 0;
    const fuel = Number(fuelprice.value) > 0 ? Number(fuelprice.value) : DEFAULT_FUEL_PRICE;
    const type = vehicleType.value;
    const modelName = vehicleModel.value;

    /* Validation */
    if (!from || !to) {
        alert("Please enter both origin and destination.");
        return;
    }
    // if (!km || km <= 0) {
    //     alert("Please enter a valid distance.");
    //     return;
    // }
    if (!fuel || fuel <= 0) {
        alert("Please enter a valid fuel price.");
        return;
    }
    if (!type) {
        alert("Please select a vehicle type.");
        return;
    }
    if (!modelName) {
        alert("Please select a vehicle model.");
        return;
    }

    if (from.toLowerCase() === to.toLowerCase()) { // Avoid same origin and destination
        alert("Origin and destination must be different.");
        return;
    }

    /* Fetch route & distance in km from Map API */
    let routeData = null;
    try {
        calculateBtn.disabled = true;
        calculateBtn.textContent = "Calculating...";
        let url = "/api/route?origin=" + encodeURIComponent(from) +
            "&destination=" + encodeURIComponent(to);
        if (origin.dataset.lat && origin.dataset.lon) {
            url += "&origin_lat=" + encodeURIComponent(origin.dataset.lat) +
                "&origin_lon=" + encodeURIComponent(origin.dataset.lon);
        }
        if (destination.dataset.lat && destination.dataset.lon) {
            url += "&dest_lat=" + encodeURIComponent(destination.dataset.lat) +
                "&dest_lon=" + encodeURIComponent(destination.dataset.lon);
        }
        const response = await fetch(url);
        const data = await response.json();
        if (!response.ok || !data.distance_km) {
            alert(data.error || "Could not fetch distance from map API.");
            return;
        }
        routeData = data;
        km = Number(data.distance_km);
        var durationMin = data.duration_min !== undefined ? data.duration_min : null;
    } catch (err) {
        alert("Map API unavailable. Make sure the Flask server is running.");
        return;
    } finally {
        calculateBtn.disabled = false;
        calculateBtn.textContent = "Calculate Fuel";
    }

    lastTrip = {
        from: from,
        to: to,
        km: km,
        durationMin: durationMin,
        routeData: routeData
    };

    emitFuelCalculation(lastTrip, type, modelName, fuel);
});
