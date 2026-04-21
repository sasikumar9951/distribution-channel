import axios from 'axios';

async function verifyLatestFreight() {
  const baseUrl = 'http://localhost:5002';
  const product = 'Soy Doc';
  const destination = 'INDIAN PORT';
  
  try {
    const url = `${baseUrl}/api/freight/suggestions?product=${encodeURIComponent(product)}&destination=${encodeURIComponent(destination)}`;
    console.log(`Calling: ${url}`);
    
    const res = await axios.get(url);
    const data = res.data;
    
    console.log(`Matched results: ${data.matched?.length || 0}`);
    console.log(`Similar results: ${data.similar?.length || 0}`);
    
    const allResults = [...(data.matched || []), ...(data.similar || [])];
    const names = allResults.map(r => r.name);
    const uniqueNames = new Set(names);
    
    console.log(`Total results (matched + similar): ${allResults.length}`);
    console.log(`Unique manufacturer names: ${uniqueNames.size}`);
    
    if (allResults.length === uniqueNames.size) {
      console.log('SUCCESS: No duplicate manufacturers found. Each terminal has only one (the latest) record.');
    } else {
      console.log('FAILURE: Duplicate manufacturers found!');
      const counts = {};
      names.forEach(n => { counts[n] = (counts[n] || 0) + 1; });
      Object.keys(counts).forEach(n => {
        if (counts[n] > 1) console.log(`  - ${n}: ${counts[n]} times`);
      });
    }
    
    // Sample check for Aadityaa
    const aadityaa = allResults.find(r => r.name === 'AADITYAA PROTEIN PVT LTD');
    if (aadityaa) {
      console.log('Sample record for AADITYAA PROTEIN PVT LTD:');
      console.log(JSON.stringify(aadityaa, null, 2));
    }

  } catch (err) {
    console.error('Verification failed:', err.message);
    if (err.response) {
      console.error('Response Status:', err.response.status);
      console.error('Response Data:', JSON.stringify(err.response.data, null, 2));
    } else if (err.request) {
      console.error('No response received from server.');
    } else {
      console.error('Error config:', err.config);
    }
    process.exit(1);
  }
}

verifyLatestFreight();
