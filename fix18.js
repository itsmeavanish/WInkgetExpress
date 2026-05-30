const fs = require('fs');
let c = fs.readFileSync('frontend/WinkgetExpress/my-app/app/(tabs)/earnings.tsx', 'utf8');
c = c.replace(/  topBar:/, '  topBarLeft: { flex: 1 },\n  topBar:');
fs.writeFileSync('frontend/WinkgetExpress/my-app/app/(tabs)/earnings.tsx', c);

c = fs.readFileSync('frontend/WinkgetExpress/my-app/app/(tabs)/help.tsx', 'utf8');
c = c.replace(/import \{ TouchableOpacity, TextInput,\n/, 'import { ');
c = c.replace(/<CustomAlert[\s\S]*?onClose=\{.*?\} \/>/g, '');
c = c.replace(/  topBar:/, '  topBarLeft: { flex: 1 },\n  topBar:');
c = c.replace(/onPress=\{handleSupportCall\}/g, '');
c = c.replace(/onPress=\{handleEmergencySOS\}/g, '');
fs.writeFileSync('frontend/WinkgetExpress/my-app/app/(tabs)/help.tsx', c);
