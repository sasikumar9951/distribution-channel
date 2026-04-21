import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const API_BASE = 'http://localhost:5001/api'; // Adjust based on your environment

async function testSuggestionsBreakdown() {
  try {
    console.log("Testing Suggestions API Breakdown Enhancement...");
    const url = `${API_BASE}/freight/suggestions?product=Pioneer&destination=Nagpur`;
    const res = await axios.get(url);
    
    if (res.data.matched && res.data.matched.length > 0) {
      const first = res.data.matched[0];
      console.log("\nSuccess! Sample Suggestion found.");
      console.log("Name:", first.name);
      console.log("Rate (PMT):", first.freight);
      console.log("Breakdown:", JSON.stringify(first.breakdown, null, 2));
      
      if (first.breakdown.basic_freight > 0) {
        console.log("\n✅ PASS: Basic Freight is populated.");
      } else {
        console.log("\n❌ FAIL: Basic Freight is still 0.");
      }
    } else {
      console.log("No matched suggestions found to test with.");
    }
  } catch (err) {
    console.error("Test failed:", err.message);
  }
}

testSuggestionsBreakdown();
