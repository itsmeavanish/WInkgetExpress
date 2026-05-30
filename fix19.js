const fs = require('fs');

function fix(f) {
  let c = fs.readFileSync(f, 'utf8');
  c = c.replace(/<CustomAlert[\s\S]*?\/>/, ''); // clean one more time if needed
  c = c.replace(/import \{ /, 'import { TouchableOpacity, ');
  fs.writeFileSync(f, c);
}
fix('frontend/WinkgetExpress/my-app/app/(tabs)/help.tsx');
