import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const API_BASE = 'http://localhost:5001';

async function testPredict() {
  try {
    const res = await axios.post(`${API_BASE}/api/freight/predict`, {
      distance_km: 150,
      vehicle_type: 'Standard Truck',
      fuel_price: 90
    });
    console.log("Prediction Response:", JSON.stringify(res.data, null, 2));
    if (res.data.breakdown) {
      console.log("✅ Breakdown found!");
    } else {
      console.log("❌ Breakdown MISSING!");
    }
  } catch (err) {
    console.error("Test failed:", err.message);
  }
}

testPredict();
