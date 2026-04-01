import fetch from 'node-fetch';

async function test() {
  try {
    const res = await fetch('http://localhost:5001/api/master-data/settings/logistics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: { test: 123 } })
    });
    const data = await res.json();
    console.log('Status:', res.status);
    console.log('Body:', data);
  } catch (err) {
    console.error(err);
  }
}
test();
