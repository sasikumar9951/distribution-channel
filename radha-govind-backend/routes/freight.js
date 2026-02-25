import express from "express";
import axios from "axios";
const router = express.Router();
import { limiters } from "../utils/rate-limiter.js";
// 1. IMPORT REQUIRED MODULES FOR PYTHON EXECUTION
import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const freightRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // --- HELPER FUNCTION: Calculate Distance (Optional utility) ---
  const getDistance = async (origin, destination) => {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) return null;

    try {
      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(
        origin
      )}&destinations=${encodeURIComponent(destination)}&key=${apiKey}`;
      const response = await axios.get(url);
      const data = response.data;

      if (data.status === "OK" && data.rows[0].elements[0].status === "OK") {
        return data.rows[0].elements[0].distance.value / 1000; // KM
      }
    } catch (error) {
      console.error("Error fetching distance:", error.message);
    }
    return null;
  }

  // 1. GET ALL FREIGHT DATA (With Pagination)
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 35 - paginated database query
      const page = Number.parseInt(req.query.page) || 1;
      const limit = 100;
      const offset = (page - 1) * limit;
      const client = await pool.connect();

      const result = await client.query(
        'SELECT * FROM freight_list ORDER BY "fDate" DESC LIMIT $1 OFFSET $2',
        [limit, offset]
      );

      // Get total count for pagination
      const countResult = await client.query(
        "SELECT COUNT(*) FROM freight_list"
      );
      const totalRecords = Number.parseInt(countResult.rows[0].count);

      client.release();

      res.json({
        data: result.rows,
        pagination: {
          total: totalRecords,
          page: page,
          pages: Math.ceil(totalRecords / limit),
        },
      });
    } catch (err) {
      console.error("Error fetching freight list:", err);
      res.status(500).json({ error: "Database error" });
    }
  });

  // --- NEW: CHECK HISTORY (Priority 1 Logic - with Smart Fallback) ---
  // --- NEW: CHECK HISTORY (Priority 1 Logic - with Smart First-Word Fallback) ---
  router.get("/history", lenientLimiter, async (req, res) => {
    const { destination } = req.query;

    // console.log("🔍 History API called");

    if (!destination) return res.json({ found: false });

    try {
      const client = await pool.connect();

      // 1. First Attempt: Standard Search (Full Address Check)
      let query = `
        SELECT * FROM freight_list 
        WHERE "toParty" ILIKE $1 
           OR $2 ILIKE ('%' || "toParty" || '%')
        ORDER BY "fDate" DESC 
        LIMIT 1
      `;

      let result = await client.query(query, [`%${destination}%`, destination]);

      // 2. Second Attempt: Smart Fallback (First Word Match)
      if (result.rows.length === 0) {
        // console.log("⚠️ No direct match. Trying Smart Fallback");

        // Logic: "Suguna Foods Pvt Ltd" -> "Suguna"
        // இது "Food" vs "Foods" போன்ற பிரச்சனைகளை சரிசெய்யும்.
        const cleanName = destination.split(",")[0].trim();
        const firstWord = cleanName.split(" ")[0].trim();

        // பாதுகாப்புக்கு: 3 எழுத்துக்கு மேல் இருந்தால் மட்டும் தேடு (e.g. "The" போன்றவற்றை தவிர்க்க)
        if (firstWord.length > 3) {
          // console.log("🔎 Searching for First Word:", firstWord);
          const fallbackQuery = `
                  SELECT * FROM freight_list 
                  WHERE "toParty" ILIKE $1 
                  ORDER BY "fDate" DESC 
                  LIMIT 1
              `;
          result = await client.query(fallbackQuery, [`%${firstWord}%`]);
        }
      }

      client.release();

      // console.log(`✅ History API search completed`);

      if (result.rows.length > 0) {
        const record = result.rows[0];
        // console.log("🎉 Match Found!");

        res.json({
          found: true,
          data: {
            name: record.fromParty,
            party: "History (Past Record)",
            location: record.fromParty,
            price: record.pmt,
            address:
              "Based on past delivery on " +
              new Date(record.fDate).toLocaleDateString(),
            lat: 0,
            lng: 0,
            distanceKm: record.distance || "Unknown",
            source: "History",
          },
        });
      } else {
        // console.log("❌ Still No Match Found");
        res.json({ found: false });
      }
    } catch (err) {
      console.error("History Check Error:", err);
      res.status(500).json({ error: "Check failed" });
    }
  });

  // 2. ADD NEW FREIGHT (Insert Freight Record)
  router.post("/", moderateLimiter, async (req, res) => {
    try {
      const {
        fDate,
        fromParty,
        toParty,
        transportName,
        items,
        itemsQty,
        pmt,
        distance,
      } = req.body;

      // Default distance to 0 if not provided
      const distanceValue = distance || 0;

      // console.log("POST /api/freight called with:", {
      //   fDate,
      //   fromParty,
      //   toParty,
      //   transportName,
      //   items,
      //   itemsQty,
      //   pmt,
      //   distance: distanceValue,
      // });

      const client = await pool.connect();
      const result = await client.query(
        `INSERT INTO freight_list ("fDate", "fromParty", "toParty", "transportName", items, "itemsQty", pmt, distance)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          fDate,
          fromParty,
          toParty,
          transportName,
          items,
          itemsQty,
          pmt,
          distanceValue,
        ]
      );
      client.release();

      // console.log("Inserted freight:", result.rows[0]);
      res.status(201).json({
        success: true,
        message: "Freight added successfully",
        data: result.rows[0],
      });
    } catch (err) {
      console.error("Error adding freight:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // 3. CALCULATE FREIGHT COST (Python Integration)
  router.post("/calculate", moderateLimiter, async (req, res) => {
    const {
      distance_km,
      fuel_price,
      vehicle_type,
      driver_wage,
      trip_expenses,
      load_weight_tonnes,
      return_load_probability,
    } = req.body;

    // Validate required inputs
    if (!distance_km || !fuel_price) {
      return res
        .status(400)
        .json({ error: "Missing required parameters (distance, fuel_price)" });
    }

    // Prepare arguments for Python script
    const args = [
      distance_km.toString(),
      fuel_price.toString(),
      vehicle_type || "Truck",
      driver_wage ? driver_wage.toString() : "500",
      trip_expenses ? trip_expenses.toString() : "200",
      load_weight_tonnes ? load_weight_tonnes.toString() : "10",
      return_load_probability ? return_load_probability.toString() : "0.5",
    ];

    // Spawn Python process
    const pythonScriptPath = path.join(__dirname, "..", "freight_model.py");
    const pythonProcess = spawn("python", [pythonScriptPath, ...args]);

    let dataString = "";
    let errorString = "";

    // Collect data from Python script (stdout)
    pythonProcess.stdout.on("data", (data) => {
      dataString += data.toString();
    });

    // Collect error messages (stderr)
    pythonProcess.stderr.on("data", (data) => {
      errorString += data.toString();
      console.error(`Python Logic Error: ${data}`);
    });

    // Handle process close
    pythonProcess.on("close", (code) => {
      if (code !== 0) {
        console.error(`Python script exited with code ${code}`);
        return res
          .status(500)
          .json({ error: "Cost calculation failed in Python model." });
      }

      try {
        // Parse the JSON output from Python
        const result = JSON.parse(dataString);

        if (result.error) {
          return res.status(400).json({ error: result.error });
        }

        // Send the formatted response to frontend
        res.json({
          success: true,
          estimatedCost: result.estimated_cost,
          source: "PYTHON_MODEL", // Indicator for successful Python integration
          breakdown: {
            base_rate: result.base_rate,
            fuel_surcharge_amount: result.fuel_surcharge_amount,
            driver_allowance: result.driver_allowance,
            distance_km: result.distance_km,
            total_cost: result.estimated_cost,
          },
        });
      } catch (err) {
        console.error("Failed to parse Python output:", err);
        res.status(500).json({
          error: "Invalid data received from Python model.",
          raw_output: dataString,
        });
      }
    });
  });

  // Train ML model (spawn python freight_model_ml.py train)
  router.post("/train-model", moderateLimiter, async (req, res) => {
    try {
      const pythonScriptPath = path.join(
        __dirname,
        "..",
        "freight_model_ml.py"
      );
      const py = spawn("python", [pythonScriptPath, "train"]);
      let out = "";
      let err = "";
      py.stdout.on("data", (d) => (out += d.toString()));
      py.stderr.on("data", (d) => (err += d.toString()));
      py.on("close", (code) => {
        if (code !== 0) {
          console.error("ML trainer error:", err);
          return res
            .status(500)
            .json({ error: "Training failed", details: err || out });
        }
        try {
          const parsed = JSON.parse(out.split("\n").slice(-1)[0]);
          return res.json({ status: "trained", details: parsed });
        } catch (e) {
          return res.json({ status: "trained", raw: out });
        }
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Predict freight cost using ML model (if available) or fallback to rule-based
  router.post("/predict", moderateLimiter, async (req, res) => {
    const {
      distance_km,
      vehicle_type,
      fuel_price,
      driver_wage,
      trip_expenses,
    } = req.body;

    if (!distance_km || !vehicle_type) {
      return res
        .status(400)
        .json({ error: "distance_km and vehicle_type are required" });
    }

    try {
      const pythonScriptPath = path.join(
        __dirname,
        "..",
        "freight_model_ml.py"
      );
      const modelPath = path.join(__dirname, "..", "model.joblib");

      // Check if model exists; if so, use ML prediction, else use rule-based
      if (fs.existsSync(modelPath)) {
        // Spawn ML predictor
        const py = spawn("python", [
          pythonScriptPath,
          "predict",
          "--distance",
          distance_km.toString(),
          "--vehicle",
          vehicle_type,
        ]);
        let out = "";
        let err = "";
        py.stdout.on("data", (d) => (out += d.toString()));
        py.stderr.on("data", (d) => (err += d.toString()));
        py.on("close", (code) => {
          if (code !== 0) {
            console.warn(
              "ML prediction failed, falling back to rule-based:",
              err
            );
            // Fallback to rule-based
            return res.json({
              source: "rule-based",
              estimatedCost: estimateRuleBased(
                distance_km,
                vehicle_type,
                fuel_price,
                driver_wage,
                trip_expenses
              ),
            });
          }
          try {
            const parsed = JSON.parse(out.trim());
            return res.json({
              source: "ml",
              estimatedCost: parsed.predicted_cost,
            });
          } catch (e) {
            return res.json({
              source: "rule-based",
              estimatedCost: estimateRuleBased(
                distance_km,
                vehicle_type,
                fuel_price,
                driver_wage,
                trip_expenses
              ),
            });
          }
        });
      } else {
        // No model; use rule-based directly
        res.json({
          source: "rule-based",
          estimatedCost: estimateRuleBased(
            distance_km,
            vehicle_type,
            fuel_price,
            driver_wage,
            trip_expenses
          ),
        });
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Helper: Rule-based cost estimation (fallback)
  const estimateRuleBased = (
    distance,
    vehicleType,
    fuelPrice,
    driverWage,
    tripExpenses
  ) => {
    const rates = {
      "Standard Truck": 50,
      Container: 80,
      Trailer: 100,
      "Mini Truck": 35,
    };
    const baseRate = rates[vehicleType] || 50;
    const baseCost = distance * baseRate;
    const fuelSurcharge = baseCost * 0.1;
    const driverAllowance = distance > 500 ? 1000 : 500;
    return Math.round(baseCost + fuelSurcharge + driverAllowance);
  }

  // DELETE FREIGHT BY ID
  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 451
      const { id } = req.params;
      // console.log("DELETE /api/freight/:id called with id =", id);

      const client = await pool.connect();
      const result = await client.query(
        "DELETE FROM freight_list WHERE id = $1 RETURNING *",
        [id]
      );
      client.release();

      // console.log("DELETE result:", result.rowCount, "rows affected");

      if (!result || result.rowCount === 0) {
        console.warn("Freight not found for id:", id);
        return res.status(404).json({ message: "Freight not found", id });
      }
      res.json({ message: "Deleted successfully", data: result.rows[0] });
    } catch (err) {
      console.error("Error deleting freight:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // UPDATE FREIGHT BY ID
  router.put("/:id", moderateLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 477
      const { id } = req.params;
      const {
        fDate,
        fromParty,
        toParty,
        transportName,
        items,
        itemsQty,
        pmt,
        distance,
      } = req.body;

      // console.log("PUT /api/freight/:id called with id =", id);
      // console.log("Update data:", {
      //   fDate,
      //   fromParty,
      //   toParty,
      //   transportName,
      //   items,
      //   itemsQty,
      //   pmt,
      //   distance,
      // });

      const client = await pool.connect();
      const result = await client.query(
        `UPDATE freight_list SET 
          "fDate" = COALESCE($1, "fDate"),
          "fromParty" = COALESCE($2, "fromParty"),
          "toParty" = COALESCE($3, "toParty"),
          "transportName" = COALESCE($4, "transportName"),
          items = COALESCE($5, items),
          "itemsQty" = COALESCE($6, "itemsQty"),
          pmt = COALESCE($7, pmt),
          distance = COALESCE($8, distance)
        WHERE id = $9
        RETURNING *`,
        [
          fDate,
          fromParty,
          toParty,
          transportName,
          items,
          itemsQty,
          pmt,
          distance,
          id,
        ]
      );
      client.release();

      // console.log("UPDATE result:", result.rowCount, "rows affected");

      if (!result || result.rowCount === 0) {
        console.warn("Freight not found for id:", id);
        return res.status(404).json({ message: "Freight not found", id });
      }

      // console.log("Updated freight:", result.rows[0]);
      res.json({
        success: true,
        message: "Updated successfully",
        data: result.rows[0],
      });
    } catch (err) {
      console.error("Error updating freight:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default freightRouterFactory;
