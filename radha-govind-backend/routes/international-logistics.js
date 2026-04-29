import express from "express";
import { limiters } from "../utils/rate-limiter.js";

// Haversine distance
const haversineKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};

const internationalRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();

  // POST /api/international-logistics/calculate — Single unit calculation
  router.post("/calculate", lenientLimiter, async (req, res) => {
    try {
      const { unitId, weight, containerType, exPrice } = req.body;
      const client = await pool.connect();
      
      const settingsRes = await client.query("SELECT value FROM global_settings WHERE key = 'logistics'");
      const settings = settingsRes.rows[0]?.value || { usd_to_inr: 83.5, default_cha_fixed: 5000, default_cha_variable: 2.5 };
      const usdToInr = Number(settings.usd_to_inr) || 83.5;
      
      const unitRes = await client.query(
        "SELECT name, foreign_port, ocean_freight, cha_charges FROM unit_list WHERE id = $1",
        [unitId]
      );
      
      if (unitRes.rows.length === 0) {
        client.release();
        return res.status(404).json({ error: "Unit not found" });
      }
      
      const unit = unitRes.rows[0];
      client.release();

      const oceanFreightUSD = Number(unit.ocean_freight) || 0;
      const oceanFreightINR = oceanFreightUSD * usdToInr;
      const exPriceINR = Number(exPrice || 0) * usdToInr;
      const chaFixed = Number(unit.cha_charges) || Number(settings.default_cha_fixed);
      const chaVariable = (exPriceINR * (Number(settings.default_cha_variable) / 100));
      const totalCHACost = chaFixed + chaVariable;
      const totalCostINR = exPriceINR + oceanFreightINR + totalCHACost;
      const deliveredPricePMT = weight > 0 ? (totalCostINR / weight) : 0;

      res.json({
        success: true,
        data: {
          unitName: unit.name, port: unit.foreign_port,
          exchangeRate: usdToInr, weight,
          exPriceINR, oceanFreightINR,
          chaFixedINR: chaFixed, chaVariableINR: chaVariable,
          totalCHACost, totalCostINR,
          deliveredPricePMT: Math.round(deliveredPricePMT)
        }
      });
    } catch (err) {
      console.error("International Logistics Calculation Error:", err.message);
      res.status(500).json({ error: "Calculation failed", details: err.message });
    }
  });

  // POST /api/international-logistics/sea-routes — Multi-port comparison
  router.post("/sea-routes", lenientLimiter, async (req, res) => {
    try {
      const { unitId, productId, destinationPortId, weight, containerType } = req.body;
      if (!unitId) return res.status(400).json({ error: "unitId is required" });

      // Sea distance multiplier (Haversine × 1.4 for sea routing)
      const seaDistanceNm = (lat1, lon1, lat2, lon2) => {
        return Math.round(haversineKm(lat1, lon1, lat2, lon2) * 0.539957 * 1.4); // km→nm, ×1.4 routing factor
      };

      const client = await pool.connect();

      // 1. Fetch manufacturer unit with coords
      const unitRes = await client.query(
        `SELECT u.*, p.city as party_city, p.state as party_state 
         FROM unit_list u LEFT JOIN main_party_list p ON u.party_id = p.id 
         WHERE u.id = $1`, [unitId]
      );
      if (unitRes.rows.length === 0) {
        client.release();
        return res.status(404).json({ error: "Unit not found" });
      }
      const unit = unitRes.rows[0];

      // 2. Get unit coords
      let unitLat = Number(unit.latitude) || null;
      let unitLng = Number(unit.longitude) || null;
      if (!unitLat && unit.coords) {
        const parts = unit.coords.split(",").map(Number);
        if (parts.length === 2) { unitLat = parts[0]; unitLng = parts[1]; }
      }

      // 3. Fetch all Indian sea ports
      const portsRes = await client.query(
        "SELECT * FROM ports WHERE port_type = 'sea' AND country = 'India' AND is_active = true"
      );

      // 3b. Fetch destination foreign port (if provided)
      let destPort = null;
      if (destinationPortId) {
        const destRes = await client.query("SELECT * FROM ports WHERE id = $1", [destinationPortId]);
        destPort = destRes.rows[0] || null;
      }
      // Default: use first foreign port if none specified
      if (!destPort) {
        const defRes = await client.query("SELECT * FROM ports WHERE port_type = 'foreign' AND is_active = true LIMIT 1");
        destPort = defRes.rows[0] || null;
      }

      // 4. Fetch settings
      const settingsRes = await client.query("SELECT value FROM global_settings WHERE key = 'logistics'");
      const settings = settingsRes.rows[0]?.value || { usd_to_inr: 83.5, default_cha_fixed: 5000, default_cha_variable: 2.5, ocean_freight_usd_per_nm: 0.03 };
      const usdToInr = Number(settings.usd_to_inr) || 83.5;
      const oceanRatePerNm = Number(settings.ocean_freight_usd_per_nm) || 0.03; // USD per nautical mile per MT

      // 5. Fetch freight rates for inland estimation
      const ratesRes = await client.query("SELECT value FROM global_settings WHERE key = 'freight_rates'");
      const ratesConfig = ratesRes.rows[0]?.value || null;
      const perKmRate = ratesConfig?.per_km_rates?.["Standard Truck"] || 50;
      const payloadTons = ratesConfig?.payload_tons?.["Standard Truck"] || 25;

      // 6. Fetch product price if available
      let exPrice = 0;
      if (productId) {
        const priceRes = await client.query(
          `SELECT price FROM product_prices WHERE product_id = $1 AND unit_id = $2 
           ORDER BY created_at DESC LIMIT 1`, [productId, unitId]
        );
        if (priceRes.rows.length > 0) exPrice = Number(priceRes.rows[0].price);
      }

      client.release();

      // 7. Calculate route for each port
      const routes = portsRes.rows.map(port => {
        // Inland distance (manufacturer → port)
        let inlandDistKm = 0;
        if (unitLat && unitLng) {
          inlandDistKm = Math.round(haversineKm(unitLat, unitLng, Number(port.latitude), Number(port.longitude)) * 1.3); // 1.3x for road factor
        }

        // Inland freight estimate (PMT)
        const inlandTotalTrip = inlandDistKm * perKmRate * 1.1; // +10% fuel
        const inlandFreightPMT = payloadTons > 0 ? Math.round(inlandTotalTrip / payloadTons) : 0;

        // Port/CHA charges
        const chaFixed = Number(unit.cha_charges) || Number(settings.default_cha_fixed);
        const chaVariable = exPrice * (Number(settings.default_cha_variable) / 100);
        const totalCHA = chaFixed + chaVariable;

        // Ocean freight — varies per port based on sea distance to destination
        let oceanFreightUSD = 0;
        let seaDistNm = 0;
        if (destPort && destPort.latitude && destPort.longitude) {
          seaDistNm = seaDistanceNm(Number(port.latitude), Number(port.longitude), Number(destPort.latitude), Number(destPort.longitude));
          // Per-port rate: if unit has a stored rate, adjust proportionally by distance;
          // otherwise use configurable base rate × distance
          const unitBaseRate = Number(unit.ocean_freight) || 0;
          if (unitBaseRate > 0) {
            // Scale unit's stored rate by this port's relative distance
            // (shorter sea distance = cheaper ocean freight)
            oceanFreightUSD = Math.round(unitBaseRate * (seaDistNm / Math.max(seaDistNm, 1)));
            // Ensure variation: apply distance-based adjustment factor
            oceanFreightUSD = Math.round(unitBaseRate + (seaDistNm * oceanRatePerNm * 0.5));
          } else {
            oceanFreightUSD = Math.round(seaDistNm * oceanRatePerNm);
          }
        } else {
          // No destination port coords — use unit's stored rate as-is
          oceanFreightUSD = Number(unit.ocean_freight) || 0;
        }
        const oceanFreightINR = oceanFreightUSD * usdToInr;

        // Total
        const totalCost = exPrice + inlandFreightPMT + totalCHA + oceanFreightINR;

        return {
          port: { id: port.id, name: port.name, city: port.city, state: port.state },
          inlandDistanceKm: inlandDistKm,
          inlandFreightPMT,
          chaCharges: { fixed: chaFixed, variable: Math.round(chaVariable), total: Math.round(totalCHA) },
          oceanFreight: { usd: oceanFreightUSD, inr: Math.round(oceanFreightINR), seaDistanceNm: seaDistNm },
          exPrice,
          totalCostPMT: Math.round(totalCost),
          exchangeRate: usdToInr,
          destinationPort: destPort ? { name: destPort.name, city: destPort.city } : null
        };
      });

      // 8. Sort by total cost
      routes.sort((a, b) => a.totalCostPMT - b.totalCostPMT);

      res.json({
        success: true,
        manufacturer: { name: unit.name, location: unit.unit_name, city: unit.city || unit.party_city },
        routes,
        bestRoute: routes[0] || null
      });
    } catch (err) {
      console.error("Sea Routes Error:", err.message);
      res.status(500).json({ error: "Sea route calculation failed", details: err.message });
    }
  });

  // GET /api/international-logistics/ports — List all ports
  router.get("/ports", lenientLimiter, async (req, res) => {
    try {
      const client = await pool.connect();
      const result = await client.query("SELECT * FROM ports WHERE is_active = true ORDER BY name");
      client.release();
      res.json({ data: result.rows });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default internationalRouterFactory;
