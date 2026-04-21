import axios from 'axios';

async function verifyNewPlaces() {
  const baseUrl = 'http://127.0.0.1:5001';
  const product = 'Soy Doc';
  const destination = 'Nagpur';
  
  try {
    const url = `${baseUrl}/api/freight/suggestions?product=${encodeURIComponent(product)}&destination=${encodeURIComponent(destination)}`;
    console.log(`Calling API: ${url}`);
    
    const res = await axios.get(url);
    const data = res.data;
    
    const others = data.others || [];
    console.log(`API returned ${others.length} Google results.`);
    
    if (others.length > 0) {
      others.slice(0, 3).forEach((r, i) => {
        console.log(`Result #${i+1}:`);
        console.log(`  Name: ${r.name}`);
        console.log(`  Phone: ${r.phone}`);
        console.log(`  Website: ${r.website}`);
        console.log(`  Freight: ${r.freight} (Should be 0)`);
      });
    } else {
      console.log("No Google results returned. Check API Key or Search Query.");
    }

  } catch (err) {
    console.error("Verification failed:", err.message);
    if (err.response) console.error("Error data:", err.response.data);
  }
}

verifyNewPlaces();
