import axios from 'axios';

async function debugSuggestions() {
  const baseUrl = 'http://127.0.0.1:5001';
  const product = 'Soy Doc';
  const destination = 'PIONEER INDUSTRIES PRIVATE LTD';
  
  try {
    const url = `${baseUrl}/api/freight/suggestions?product=${encodeURIComponent(product)}&destination=${encodeURIComponent(destination)}`;
    console.log(`Calling: ${url}`);
    
    const res = await axios.get(url);
    const data = res.data;
    
    const matched = data.matched || [];
    console.log(`API returned ${matched.length} matched results.`);
    
    matched.forEach((r, i) => {
      console.log(`Rank #${i+1}:`);
      console.log(`  Name: "${r.name}"`);
      console.log(`  Key: "${r.name.trim().toLowerCase()}"`);
      console.log(`  Date (info): ${r.info}`);
      console.log(`  fDate (hidden): ${r.fDate}`);
    });

  } catch (err) {
    console.error("Debug failed:", err.message);
  }
}

debugSuggestions();
