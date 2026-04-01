import express from "express";
import { limiters } from "../utils/rate-limiter.js";

const internationalRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();

  // POST /api/international-logistics/calculate
  router.post("/calculate", lenientLimiter, async (req, res) => {
    try {
      const { unitId, weight, containerType, exPrice } = req.body;
      console.log(`[DEBUG] Overseas Calc Request: Unit=${unitId}, Wt=${weight}, Type=${containerType}, ExPrice=${exPrice}`);

      const client = await pool.connect();
      
      // 1. Fetch Global Settings
      const settingsRes = await client.query("SELECT value FROM global_settings WHERE key = 'logistics'");
      const settings = settingsRes.rows[0]?.value || { 
        usd_to_inr: 83.5, 
        default_cha_fixed: 5000, 
        default_cha_variable: 2.5 
      };
      const usdToInr = Number(settings.usd_to_inr) || 83.5;
      
      // 2. Fetch Unit Specific Logistics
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

      // 3. Calculation Logic
      const oceanFreightUSD = Number(unit.ocean_freight) || 0;
      const oceanFreightINR = oceanFreightUSD * usdToInr;
      const exPriceINR = Number(exPrice || 0) * usdToInr;
      
      // CHA: Unit specific fixed OR Global Fixed default
      const chaFixed = Number(unit.cha_charges) || Number(settings.default_cha_fixed);
      // Variable % is typically of Ex-Work value
      const chaVariable = (exPriceINR * (Number(settings.default_cha_variable) / 100));
      const totalCHACost = chaFixed + chaVariable;
      
      const totalCostINR = exPriceINR + oceanFreightINR + totalCHACost;
      const deliveredPricePMT = weight > 0 ? (totalCostINR / weight) : 0;

      res.json({
        success: true,
        data: {
          unitName: unit.name,
          port: unit.foreign_port,
          exchangeRate: usdToInr,
          weight: weight,
          exPriceINR: exPriceINR,
          oceanFreightINR: oceanFreightINR,
          chaFixedINR: chaFixed,
          chaVariableINR: chaVariable,
          totalCHACost: totalCHACost,
          totalCostINR: totalCostINR,
          deliveredPricePMT: Math.round(deliveredPricePMT)
        }
      });
    } catch (err) {
      console.error("International Logistics Calculation Error:", err.message);
      res.status(500).json({ 
        error: "Calculation failed", 
        details: err.message 
      });
    }
  });

  return router;
};

export default internationalRouterFactory;
