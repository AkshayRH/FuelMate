/* ============================================================
   dashboard.js - Updates right-side dashboard on calculation
   ============================================================ */

(function () {
    const dashboardEl = document.getElementById("dashboard");
    const routeEl = document.getElementById("dashRoute");
    const costEl = document.getElementById("dashCost");
    const costPerKmEl = document.getElementById("dashCostPerKm");
    const fuelEl = document.getElementById("dashFuel");
    const fuelRateEl = document.getElementById("dashFuelRate");
    const durationEl = document.getElementById("dashDuration");
    const distanceEl = document.getElementById("dashDistance");
    const vehicleEl = document.getElementById("dashVehicle");
    const mileageEl = document.getElementById("dashMileage");
    const countryWarningEl = document.getElementById("countryWarning");
    const countryWarningTextEl = document.getElementById("countryWarningText");

    function formatDuration(minutes) {
        if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes))) {
            return "—";
        }
        const total = Math.max(1, Math.round(Number(minutes)));
        const hrs = Math.floor(total / 60);
        const mins = total % 60;
        if (hrs === 0) return mins + " min";
        return mins > 0 ? hrs + "h " + mins + "m" : hrs + "h";
    }

    document.addEventListener("fuelCalculated", function (event) {
        const data = event.detail;
        if (!data) return;

        if (dashboardEl) {
            dashboardEl.classList.remove("dashboard--animate");
            void dashboardEl.offsetWidth;
            dashboardEl.classList.add("dashboard--animate");

            if (window.innerWidth <= 860) {
                const mapEl = document.getElementById("mapContainer");
                const targetEl = mapEl || dashboardEl;
                requestAnimationFrame(function () {
                    targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
                });
            }
        }

        if (routeEl) {
            routeEl.textContent = data.from + " -> " + data.to;
        }
        if (costEl) {
            costEl.textContent = data.totalCost !== "N/A" ? "Rs. " + data.totalCost : "N/A";
        }
        if (costPerKmEl) {
            const perKm = data.totalCost !== "N/A" && data.km > 0
                ? (Number(data.totalCost) / data.km).toFixed(2)
                : null;
            costPerKmEl.textContent = perKm ? "Rs. " + perKm + " / km" : "-";
        }
        if (fuelEl) {
            fuelEl.textContent = data.fuelNeeded !== "N/A" ? data.fuelNeeded + " L" : "N/A";
        }
        if (fuelRateEl) {
            fuelRateEl.textContent = "Fuel @ Rs. " + data.fuel + " / L";
        }
        if (durationEl) {
            durationEl.textContent = formatDuration(data.durationMin);
        }
        if (distanceEl) {
            distanceEl.textContent = "Distance: " + data.km + " km";
        }
        if (vehicleEl) {
            vehicleEl.textContent = data.modelName;
        }
        if (mileageEl) {
            mileageEl.textContent = data.mileage ? data.mileage + " km/l (" + data.type + ")" : data.type;
        }
        if (countryWarningEl) {
            const isDifferent = Boolean(
                data.differentCountry || (data.routeData && data.routeData.different_country)
            );
            countryWarningEl.hidden = !isDifferent;
        }
    });

    document.addEventListener("fuelReset", function () {
        if (dashboardEl) {
            dashboardEl.classList.remove("dashboard--animate");
        }
        if (routeEl) routeEl.textContent = "Enter trip details to calculate";
        if (costEl) costEl.textContent = "—";
        if (costPerKmEl) costPerKmEl.textContent = "Cost per km";
        if (fuelEl) fuelEl.textContent = "—";
        if (fuelRateEl) fuelRateEl.textContent = "Fuel rate";
        if (durationEl) durationEl.textContent = "—";
        if (distanceEl) distanceEl.textContent = "Distance: —";
        if (vehicleEl) vehicleEl.textContent = "—";
        if (mileageEl) mileageEl.textContent = "Mileage";
        if (countryWarningEl) countryWarningEl.hidden = true;
    });
})();
