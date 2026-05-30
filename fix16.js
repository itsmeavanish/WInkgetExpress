const fs = require('fs');

function addImports(f) {
  let c = fs.readFileSync(f, 'utf8');
  c = c.replace(/import \{/, 'import { TouchableOpacity, TextInput,');
  fs.writeFileSync(f, c);
}
addImports('frontend/WinkgetExpress/my-app/app/(tabs)/help.tsx');
addImports('frontend/WinkgetExpress/my-app/app/(tabs)/profile.tsx');
