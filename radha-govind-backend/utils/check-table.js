require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});

async function checkTableColumns(tableName) {
    try {
        const result = await pool.query(
            "SELECT column_name FROM information_schema.columns WHERE table_name=$1 ORDER BY ordinal_position",
            [tableName]
        );
        console.log(`${tableName} columns:`);
        result.rows.forEach((row) => console.log("  -", row.column_name));
    } catch (err) {
        console.error(err.message);
    } finally {
        await pool.end();
    }
}

module.exports = checkTableColumns;
