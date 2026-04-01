async function test() {
  const url = 'http://localhost:5001/api/freight/suggestions?product=Rice+DDGS&destination=Sampoorna+Feeds+Pvt+Ltd.,+Phagwara,+Punjab,+India';
  try {
    const res = await fetch(url);
    const data = await res.json();
    console.log('--- API RESPONSE ---');
    console.log(JSON.stringify(data, null, 2));
    console.log('--------------------');
    console.log('Matched count:', data.matched.length);
    console.log('Similar count:', data.similar.length);
    console.log('Others count:', data.others.length);
  } catch (err) {
    console.error('Fetch Error:', err.message);
  }
}
test();
