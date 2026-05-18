import axios from 'axios';
async function run() {
  try {
    const res = await axios.post('http://127.0.0.1:3000/api/fetch-url', { url: "https://www.youtube.com/watch?v=rrjRxrsDWNM" });
    console.log(res.data);
  } catch(e: any) {
    console.log(e.response?.data);
  }
}
run();
