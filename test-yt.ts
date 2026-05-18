import { YoutubeTranscript } from 'youtube-transcript';
async function run() {
  try {
    const transcript = await YoutubeTranscript.fetchTranscript('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    console.log(transcript.slice(0, 3));
  } catch(e) {
    console.error(e);
  }
}
run();
