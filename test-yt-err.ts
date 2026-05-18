import { YoutubeTranscript } from 'youtube-transcript';
async function run() {
  try {
    await YoutubeTranscript.fetchTranscript('https://www.youtube.com/watch?v=rrjRxrsDWNM');
  } catch(e: any) {
    console.log("e.message:", e.message);
    console.log("e.toString():", e.toString());
  }
}
run();
