import axios from 'axios';

async function triggerSuggestions() {
  const baseUrl = 'http://127.0.0.1:5001';
  // Try to find a product that Pioneer ships
  const product = 'Soy Doc'; 
  const destination = 'PIONEER';
  
  try {
    const url = `${baseUrl}/api/freight/suggestions?product=${encodeURIComponent(product)}&destination=${encodeURIComponent(destination)}`;
    console.log(`Triggering: ${url}`);
    await axios.get(url);
    console.log("Trigger done.");
  } catch (err) {
    console.error("Trigger failed:", err.message);
  }
}

triggerSuggestions();
