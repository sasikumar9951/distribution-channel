import axios from 'axios';

async function testSuggestions() {
  try {
    // Assuming product "COAL" and some destination
    // We need a valid product from their DB.
    // Let's just try to hit the API with some common product name if we know one.
    // From previous checks, I saw "BIO AGRO ENERGY P" which is a party, not a product.
    
    // Let's get a product first.
    const baseUrl = 'http://localhost:5001';
    const productsRes = await axios.get(`${baseUrl}/api/products?limit=1`);
    const product = productsRes.data.data[0];
    
    if (!product) {
       console.log("No products found to test with.");
       return;
    }
    
    console.log(`Testing with product: ${product.name}`);
    
    // We need a destination that will trigger matches.
    // Based on the DB check: "SUGUNA FOOD PVT LTD" was a toParty.
    const dest = "SUGUNA FOOD PVT LTD";
    
    const url = `${baseUrl}/api/freight/suggestions?product=${encodeURIComponent(product.name)}&destination=${encodeURIComponent(dest)}`;
    console.log(`Calling: ${url}`);
    
    const res = await axios.get(url);
    console.log("Suggestions received:");
    if (res.data.matched && res.data.matched.length > 0) {
        console.log("Sample Matched Origin:", res.data.matched[0].origin);
    } else if (res.data.similar && res.data.similar.length > 0) {
        console.log("Sample Similar Origin:", res.data.similar[0].origin);
    } else {
        console.log("No matches found in DB. Check 'Others' (Google results):");
        if (res.data.others && res.data.others.length > 0) {
            console.log("Sample Others Origin:", res.data.others[0].origin);
        }
    }
  } catch (err) {
    console.error("Test failed:", err.message);
  }
}

testSuggestions();
