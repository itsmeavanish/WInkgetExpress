const fs = require('fs');
const path = require('path');

async function downloadSound() {
  const fetch = (await import('node-fetch')).default;
  const url = 'https://raw.githubusercontent.com/freeCodeCamp/cdn/master/build/testable-projects-fcc/audio/BeepSound.wav';
  const destDir = path.join(__dirname, 'public');
  const destPath = path.join(destDir, 'ringtone.wav');

  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  console.log('Downloading sound from:', url);
  try {
    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(`Failed to fetch: ${res.status} ${res.statusText}`);
    }

    const fileStream = fs.createWriteStream(destPath);
    await new Promise((resolve, reject) => {
      res.body.pipe(fileStream);
      res.body.on('error', reject);
      fileStream.on('finish', resolve);
    });

    console.log('Successfully downloaded sound to:', destPath);
  } catch (err) {
    console.error('Error downloading sound:', err.message);
    process.exit(1);
  }
}

downloadSound();
