const express = require("express");
const axios = require("axios");
const { limiters } = require("../utils/rate-limiter");
const router = express.Router();

// Helper: Distance Calculation
const getDistanceFromLatLonInKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) *
      Math.cos(deg2rad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
const deg2rad = (deg) => {
  return deg * (Math.PI / 180);
}

const plantRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  router.get("/nearby", lenientLimiter, async (req, res) => {
    const {
      lat,
      lng,
      destination,
      radius = 50,
      limit = 20,
      offset = 0,
      state,
    } = req.query;

    if (!lat || !lng || !destination) {
      return res
        .status(400)
        .json({ message: "Required: lat, lng, destination" });
    }

    const searchRadius = Number.parseFloat(radius);
    const userLat = Number.parseFloat(lat);
    const userLng = Number.parseFloat(lng);
    const searchCity = destination.toLowerCase().trim(); // User pota City (small letters)

    let suggestions = [];

    try {
      const client = await pool.connect();

      // --- 🟢 LEVEL 1: HISTORY CHECK ---
      const historyQuery = `SELECT * FROM freight_list WHERE "toParty" ILIKE $1 ORDER BY "fDate" DESC LIMIT 3`;
      const historyResult = await client.query(historyQuery, [
        `%${destination}%`,
      ]);

      if (historyResult.rows.length > 0) {
        suggestions.push({
          source: "HISTORY",
          message: "Found in Past Records 🕒",
          data: historyResult.rows.map((row) => ({
            name: row.fromParty,
            price: row.pmt,
            location: row.transportName,
          })),
        });
      }

      // --- 🔵 LEVEL 2: INTERNAL DB CHECK (Updated Logic) ---
      const plantQuery = `SELECT * FROM plant_list`;
      const plantResult = await client.query(plantQuery);

      let filtered = plantResult.rows;

      if (state) {
        filtered = filtered.filter(
          (p) => p.state && p.state.toLowerCase() === state.toLowerCase()
        );
      }

      const nearbyPlants = filtered.filter((plant) => {
        // Case A: Coordinates Iruka? (Distance Check)
        if (plant.coords) {
          const [pLat, pLng] = plant.coords.split(",").map(Number);
          const dist = getDistanceFromLatLonInKm(userLat, userLng, pLat, pLng);
          if (dist <= searchRadius) {
            plant.matchType = `${dist.toFixed(1)} km away`;
            return true;
          }
        }

        // Case B: Coordinates Illaya? (Text/City Check) - NEW LOGIC!
        // Plant location "Salem" nu irundhu, user "Salem" keta, idhu match aagum.
        if (
          plant.location &&
          plant.location.toLowerCase().includes(searchCity)
        ) {
          plant.matchType = "City Name Match";
          return true;
        }

        return false;
      });

      if (nearbyPlants.length > 0) {
        const sliced = nearbyPlants.slice(
          Number.parseInt(offset),
          Number.parseInt(offset) + Number.parseInt(limit)
        );
        suggestions.push({
          source: "INTERNAL_DB",
          message: "Found in Your Database 🏢",
          data: sliced.map((p) => ({
            name: p.name,
            location: p.location,
            distance: p.matchType, // "5 km away" or "City Name Match"
            handler: p["Handler Name"],
          })),
        });
      }

      // --- 🟠 LEVEL 3: GOOGLE API ---
      if (process.env.GOOGLE_MAPS_API_KEY) {
        try {
          const googleUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=manufacturer+near+${destination}&key=${process.env.GOOGLE_MAPS_API_KEY}`;
          const googleRes = await axios.get(googleUrl);

          if (googleRes.data.results.length > 0) {
            suggestions.push({
              source: "GOOGLE_API",
              message: "Found via Google Live Search 🌍",
              data: googleRes.data.results.slice(0, 5).map((place) => ({
                name: place.name,
                location: place.formatted_address,
                rating: place.rating,
              })),
            });
          }
        } catch (gErr) {
          console.error("Google API Err:", gErr.message);
        }
      }

      client.release();
      res.json({ success: true, suggestions });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- OTHER ROUTES (Keep POST/GET as is) ---
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      const client = await pool.connect();

      // First, check what columns exist in plant_list
      const columnsResult = await client.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'plant_list'
        ORDER BY ordinal_position
      `);

      // console.log(
      //   "plant_list columns:",
      //   columnsResult.rows.map((r) => r.column_name)
      // );

      const data = await client.query(
        "SELECT * FROM plant_list ORDER BY name ASC"
      );
      client.release();

      // Log first row column names for debugging
      if (data.rows && data.rows.length > 0) {
        // console.log(
        //   "Plant GET response - First row columns:",
        //   Object.keys(data.rows[0])
        // );
        // console.log(
        //   "Plant GET response - First row sample:",
        //   JSON.stringify(data.rows[0], null, 2)
        // );
      }

      res.json({ data: data.rows, totalCount: data.rowCount });
    } catch (err) {
      console.error("Plant GET error:", err.message);
      res
        .status(500)
        .json({ error: "Failed to fetch plants", details: err.message });
    }
  });

  router.post("/", moderateLimiter, async (req, res) => {
    // Updated POST logic - now accepts party_id instead of party name
    const {
      name,
      party_id,
      location,
      address,
      handler_name,
      handler_mobile,
      handler_email,
      gst_no,
    } = req.body;

    // Validate that party_id is provided (new requirement)
    if (!party_id) {
      return res.status(400).json({ error: "party_id is required" });
    }

    let finalCoords = null;
    if (address && process.env.GOOGLE_MAPS_API_KEY) {
      try {
        const geoUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          address
        )}&key=${process.env.GOOGLE_MAPS_API_KEY}`;
        const geoRes = await axios.get(geoUrl);
        if (geoRes.data.results.length > 0) {
          const { lat, lng } = geoRes.data.results[0].geometry.location;
          finalCoords = `${lat},${lng}`;
        }
      } catch (e) {}
    }
    try {
      const client = await pool.connect();
      const query = `INSERT INTO plant_list (name, party_id, location, address, "Handler Name", "Handler Mobile", "Handler E-Mail", gstno, coords) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`;
      const values = [
        name,
        party_id,
        location,
        address,
        handler_name || "",
        handler_mobile || "",
        handler_email || "",
        gst_no || "",
        finalCoords,
      ];
      await client.query(query, values);
      client.release();
      res.status(201).json({ message: "Added!" });
    } catch (e) {
      console.error("Plant POST error:", e);
      res
        .status(500)
        .json({ error: "Failed to add plant", details: e.message });
    }
  });

  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      console.log("DELETE /api/plant/:id called with id =", id);

      const client = await pool.connect();
      const result = await client.query(
        "DELETE FROM plant_list WHERE id = $1 RETURNING *",
        [id]
      );
      client.release();

      console.log("DELETE result:", result.rowCount, "rows affected");

      if (!result || result.rowCount === 0) {
        console.warn("Plant not found for id:", id);
        return res.status(404).json({ message: "Plant not found", id });
      }
      res.json({ message: "Deleted successfully", data: result.rows[0] });
    } catch (err) {
      console.error("Error deleting plant:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // UPDATE PLANT BY ID
  router.put("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const {
        name,
        party_id,
        location,
        address,
        "Handler Name": handlerName,
        "Handler Mobile": handlerMobile,
        "Handler E-Mail": handlerEmail,
        gstNo,
      } = req.body;

      console.log("PUT /api/plant/:id called with id =", id);
      console.log("Update data:", {
        name,
        party_id,
        location,
        address,
        handlerName,
        handlerMobile,
        handlerEmail,
        gstNo,
      });

      const client = await pool.connect();
      const result = await client.query(
        `UPDATE plant_list SET 
          name = COALESCE($1, name),
          party_id = COALESCE($2, party_id),
          location = COALESCE($3, location),
          address = COALESCE($4, address),
          "Handler Name" = COALESCE($5, "Handler Name"),
          "Handler Mobile" = COALESCE($6, "Handler Mobile"),
          "Handler E-Mail" = COALESCE($7, "Handler E-Mail"),
          gstno = COALESCE($8, gstno)
        WHERE id = $9
        RETURNING *`,
        [
          name,
          party_id,
          location,
          address,
          handlerName,
          handlerMobile,
          handlerEmail,
          gstNo,
          id,
        ]
      );
      client.release();

      console.log("UPDATE result:", result.rowCount, "rows affected");

      if (!result || result.rowCount === 0) {
        console.warn("Plant not found for id:", id);
        return res.status(404).json({ message: "Plant not found", id });
      }

      console.log("Updated plant:", result.rows[0]);
      res.json({
        success: true,
        message: "Updated successfully",
        data: result.rows[0],
      });
    } catch (err) {
      console.error("Error updating plant:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

module.exports = plantRouterFactory;
