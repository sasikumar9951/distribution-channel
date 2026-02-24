const express = require("express");
const axios = require("axios");
const router = express.Router();
const { limiters } = require("../utils/rate-limiter");

// ...existing code...
const partyRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // This path is now relative to '/api/party'
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 12
      const page = Number.parseInt(req.query.page) || 1;
      const limit = 100;
      const offset = (page - 1) * limit;
      const client = await pool.connect();
      const dataQuery = `
        SELECT 
          id,
          pname, bname, businesstype, partytype, address, local, city, state, 
          pincode, contactno, hname, desig, "hNo", email, msmestatus, items, "group"
        FROM party_list 
        ORDER BY pname ASC 
        LIMIT $1 OFFSET $2
      `;
      const dataResult = await client.query(dataQuery, [limit, offset]);
      const countQuery = "SELECT COUNT(*) FROM party_list";
      const countResult = await client.query(countQuery);
      const totalCount = Number.parseInt(countResult.rows[0].count);
      client.release();
      res.json({ data: dataResult.rows, totalCount: totalCount });
    } catch (err) {
      console.error("Error in /api/party:", err);
      res.status(500).json({
        message: "Failed to get party data!",
        error: err.message,
      });
    }
  });

  // Suggest manufacturers using 3-tier logic: history -> DB -> Google Places
  router.get("/suggest-manufacturer", lenientLimiter, async (req, res) => {
    // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 43
    const destination = req.query.destination;
    const limit = Number.parseInt(req.query.limit) || 10;
    const offset = Number.parseInt(req.query.offset) || 0;
    const state = req.query.state || null;

    if (!destination)
      return res.status(400).json({ error: "destination is required" });

    try {
      const client = await pool.connect();

      // STEP 1: History - check freight history
      const histQ = `
        SELECT * FROM freight_list
        WHERE "toParty" ILIKE $1
        ORDER BY "fDate" DESC
        LIMIT 1
      `;
      const histRes = await client.query(histQ, [`%${destination}%`]);
      if (histRes.rows.length > 0) {
        const record = histRes.rows[0];
        client.release();
        return res.json({
          source: "history",
          items: [
            {
              name: record.fromParty,
              address: record.fromAddress || record.fromParty,
              info: "Found from past freight history",
              lat: record.fromLat || null,
              lng: record.fromLng || null,
            },
          ],
        });
      }

      // STEP 2: Database search - search party_list and master_data for manufacturers
      // Try party_list first with pagination and optional state
      let dbQ = `
        SELECT pname as name, address, city, state, pincode, businesstype
        FROM party_list
        WHERE (city ILIKE $1 OR local ILIKE $1 OR pname ILIKE $1 OR address ILIKE $1)
        -- Filter removed to allow Distillery, Traders, etc.
      `;
      const dbParams = [`%${destination}%`];
      if (state) {
        dbQ += ` AND state ILIKE $${dbParams.length + 1}`;
        dbParams.push(`%${state}%`);
      }
      // count
      const countQ = `SELECT COUNT(*) AS count FROM (${dbQ}) t`;
      dbQ += ` ORDER BY pname ASC LIMIT $${dbParams.length + 1} OFFSET $${
        dbParams.length + 2
      }`;
      dbParams.push(limit, offset);

      const dbRes = await client.query(dbQ, dbParams);
      const countRes = await client.query(
        countQ,
        dbParams.slice(0, -2)
      );
      const total = Number.parseInt(countRes.rows[0]?.count ?? 0);

      if (dbRes.rows.length > 0) {
        client.release();
        return res.json({
          source: "database",
          items: dbRes.rows.map((r) => ({
            name: r.name,
            address: r.address,
            city: r.city,
            state: r.state,
            pincode: r.pincode,
          })),
          totalCount: total,
          limit,
          offset,
        });
      }

      // If master_data table exists, try it as well (defensive) with pagination
      try {
        let mdQ = `SELECT name, address, city, state, pincode FROM master_data WHERE (city ILIKE $1 OR name ILIKE $1 OR address ILIKE $1)`;
        const mdParams = [`%${destination}%`];
        if (state) {
          mdQ += ` AND state ILIKE $${mdParams.length + 1}`;
          mdParams.push(`%${state}%`);
        }
        const mdCountQ = `SELECT COUNT(*) AS count FROM (${mdQ}) t`;
        mdQ += ` ORDER BY name ASC LIMIT $${mdParams.length + 1} OFFSET $${
          mdParams.length + 2
        }`;
        mdParams.push(limit, offset);
        const mdRes = await client.query(mdQ, mdParams);
        const mdCountRes = await client.query(
          mdCountQ,
          mdParams.slice(0, -2)
        );
        const mdTotal = Number.parseInt(
          mdCountRes.rows[0]?.count ?? 0
        );
        if (mdRes.rows.length > 0) {
          client.release();
          return res.json({
            source: "database",
            items: mdRes.rows,
            totalCount: mdTotal,
            limit,
            offset,
          });
        }
      } catch (e) {
        // Optionally log error for debugging, but do not expose to user
        // console.error('Error querying master_data:', e);
      }

      // STEP 3: Google Places fallback
      const apiKey = process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        client.release();
        return res.status(404).json({
          error: "No suggestions found and GOOGLE_MAPS_API_KEY not configured",
        });
      }

      // Use Text Search: 'manufacturer near [destination]'
      const query = `manufacturer near ${destination}`;
      const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(
        query
      )}&key=${apiKey}`;
      const gRes = await axios.get(url);
      client.release();

      if (gRes.data?.results?.length > 0) {
        // Prefer negative index for slice
        const items = gRes.data.results.slice(-10).map((p) => ({
          name: p.name,
          address: p.formatted_address,
          place_id: p.place_id,
          lat: p.geometry?.location?.lat || null,
          lng: p.geometry?.location?.lng || null,
          rating: p.rating || null,
          source: "google",
        }));
        return res.json({ source: "google", items });
      }

      // Nothing found
      return res.json({ source: "none", items: [] });
    } catch (err) {
      // Only log error message, not user-controlled data
      console.error("Suggest Manufacturer Error:", err?.message || err);
      return res.status(500).json({ error: "Suggestion search failed" });
    }
  });

  // PUT - Update party by ID (using proper id column)
  router.put("/:id", moderateLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 201
      const id = req.params.id;
      const {
        pname,
        bname,
        businesstype,
        partytype,
        address,
        local,
        city,
        state,
        pincode,
        contactno,
        hname,
        desig,
        hNo,
        email,
        msmestatus,
        items,
        group,
      } = req.body;

      const client = await pool.connect();
      const updateQuery = `
        UPDATE party_list SET
          pname = COALESCE($1, pname),
          bname = COALESCE($2, bname),
          businesstype = COALESCE($3, businesstype),
          partytype = COALESCE($4, partytype),
          address = COALESCE($5, address),
          local = COALESCE($6, local),
          city = COALESCE($7, city),
          state = COALESCE($8, state),
          pincode = COALESCE($9, pincode),
          contactno = COALESCE($10, contactno),
          hname = COALESCE($11, hname),
          desig = COALESCE($12, desig),
          "hNo" = COALESCE($13, "hNo"),
          email = COALESCE($14, email),
          msmestatus = COALESCE($15, msmestatus),
          items = COALESCE($16, items),
          "group" = COALESCE($17, "group")
        WHERE id = $18
        RETURNING *
      `;

      const result = await client.query(updateQuery, [
        pname,
        bname,
        businesstype,
        partytype,
        address,
        local,
        city,
        state,
        pincode,
        contactno,
        hname,
        desig,
        hNo,
        email,
        msmestatus,
        items,
        group,
        id,
      ]);

      client.release();

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Party not found" });
      }

      res.json({ success: true, data: result.rows[0] });
    } catch (err) {
      console.error("Error updating party:", err);
      res
        .status(500)
        .json({ error: "Failed to update party", details: err.message });
    }
  });

  // DELETE - Delete party by ID (using proper id column)
  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 285
      const id = req.params.id;

      const client = await pool.connect();
      const deleteQuery = `
        DELETE FROM party_list
        WHERE id = $1
      `;

      const result = await client.query(deleteQuery, [id]);
      client.release();

      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Party not found" });
      }

      res.json({ success: true, message: "Party deleted successfully" });
    } catch (err) {
      console.error("Error deleting party:", err);
      res
        .status(500)
        .json({ error: "Failed to delete party", details: err.message });
    }
  });

  return router;
};

module.exports = partyRouterFactory;
