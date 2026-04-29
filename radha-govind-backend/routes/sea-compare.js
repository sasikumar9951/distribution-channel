/**
 * Sea Route Port Comparison API
 * GET /api/freight/sea-compare?origin=<address>&destination=<address>&product=<name>&exchange_rate=<num>
 *
 * Returns cost breakdown for 4 major Indian export ports:
 *  JNPT (Mumbai), Mundra (Gujarat), Chennai, Kolkata
 */
import express from "express";

const PORTS = [
  {
    id: "JNPT",
    name: "JNPT",
    fullName: "Jawaharlal Nehru Port Trust",
    city: "Navi Mumbai",
    state: "Maharashtra",
    coords: { lat: 18.9486, lng: 72.9377 },
    // Estimated base port charges ₹/MT (THC + documentation + seal)
    portChargesPMT: 4200,
    // Typical CHA charges ₹/MT
    chaChargesPMT: 1800,
    // Typical ocean freight USD/MT (varies by destination)
    oceanFreightUSD: 55,
    description: "Largest container port. Best for West/South route.",
  },
  {
    id: "Mundra",
    name: "Mundra",
    fullName: "Adani Mundra Port",
    city: "Kutch",
    state: "Gujarat",
    coords: { lat: 22.8438, lng: 69.7043 },
    portChargesPMT: 3900,
    chaChargesPMT: 1600,
    oceanFreightUSD: 58,
    description: "Best for Gujarat/Rajasthan origins. Growing hub.",
  },
  {
    id: "Chennai",
    name: "Chennai",
    fullName: "Chennai Port",
    city: "Chennai",
    state: "Tamil Nadu",
    coords: { lat: 13.0836, lng: 80.2897 },
    portChargesPMT: 4000,
    chaChargesPMT: 1750,
    oceanFreightUSD: 52,
    description: "Best for South India origins. Fastest turnaround.",
  },
  {
    id: "Kolkata",
    name: "Kolkata/Haldia",
    fullName: "Syama Prasad Mookerjee Port",
    city: "Kolkata",
    state: "West Bengal",
    coords: { lat: 22.5726, lng: 88.3639 },
    portChargesPMT: 3600,
    chaChargesPMT: 1500,
    oceanFreightUSD: 60,
    description: "Best for East India/Bangladesh routes.",
  },
];

// Haversine formula for straight-line distance in km
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Estimate inland freight ₹/MT based on distance (₹40-80/MT/100km)
function estimateInlandFreight(distKm) {
  if (distKm <= 100) return 1200;
  if (distKm <= 300) return distKm * 0.5;
  if (distKm <= 600) return distKm * 0.45;
  if (distKm <= 1000) return distKm * 0.4;
  return distKm * 0.35;
}

const seaCompareRouterFactory = (pool) => {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const {
      origin_lat,
      origin_lng,
      origin_name,
      destination,
      product,
      exchange_rate = 84,
      mt = 25, // default truck load
    } = req.query;

    if (!origin_lat || !origin_lng) {
      return res.status(400).json({ error: "origin_lat and origin_lng are required" });
    }

    const oLat = parseFloat(origin_lat);
    const oLng = parseFloat(origin_lng);
    const exRate = parseFloat(exchange_rate);
    const tons = parseFloat(mt);

    // Fetch latest CHA/ocean freight records from DB for each port if available
    let dbRecords = {};
    try {
      const result = await pool.query(
        `SELECT DISTINCT ON (cha_name) cha_name, cha_charges_pmt, ocean_freight_inr, ocean_freight, exchange_rate
         FROM ocean_cha_entries
         WHERE entry_type IN ('CHA', 'OceanFreight') AND cha_charges_pmt IS NOT NULL
         ORDER BY cha_name, created_at DESC`
      );
      result.rows.forEach((r) => {
        const portKey = PORTS.find((p) =>
          r.cha_name?.toLowerCase().includes(p.id.toLowerCase())
        )?.id;
        if (portKey) dbRecords[portKey] = r;
      });
    } catch (e) {
      // Continue without DB records
    }

    const portResults = PORTS.map((port) => {
      const distKm = Math.round(haversine(oLat, oLng, port.coords.lat, port.coords.lng));
      const inlandFreightPMT = Math.round(estimateInlandFreight(distKm));

      // Use DB data if available, else use port defaults
      const db = dbRecords[port.id];
      const portChargesPMT = Math.round(db ? parseFloat(db.cha_charges_pmt || port.portChargesPMT) : port.portChargesPMT);
      const chaChargesPMT = port.chaChargesPMT;

      const oceanFreightUSD = port.oceanFreightUSD;
      const oceanFreightINR = db?.ocean_freight_inr
        ? Math.round(parseFloat(db.ocean_freight_inr))
        : Math.round(oceanFreightUSD * exRate);

      const totalPMT = inlandFreightPMT + portChargesPMT + chaChargesPMT + oceanFreightINR;
      const totalTripCost = Math.round(totalPMT * tons);

      return {
        port: port.id,
        portName: port.fullName,
        city: port.city,
        state: port.state,
        description: port.description,
        distanceKm: distKm,
        breakdown: {
          inlandFreightPMT,
          portChargesPMT,
          chaChargesPMT,
          oceanFreightUSD,
          oceanFreightINR,
          totalPMT,
          totalTripCost,
          tons,
          exchangeRate: exRate,
          dataSource: db ? "historical_db" : "estimated",
        },
        totalPMT,
        recommended: false,
      };
    });

    // Mark cheapest port as recommended
    const cheapest = portResults.reduce((a, b) => (a.totalPMT < b.totalPMT ? a : b));
    cheapest.recommended = true;

    res.json({
      origin: origin_name || `${oLat},${oLng}`,
      destination: destination || "—",
      product: product || "—",
      exchange_rate: exRate,
      ports: portResults,
    });
  });

  return router;
};

export default seaCompareRouterFactory;
