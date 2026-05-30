const fs = require('fs');
function fix(f) {
  let c = fs.readFileSync(f, 'utf8');
  c = c.replace(/const styles = StyleSheet\.create\(\{/, '}\n\nconst styles = StyleSheet.create({');
  fs.writeFileSync(f, c);
}
fix('frontend/WinkgetExpress/my-app/app/(tabs)/home.tsx');
fix('frontend/WinkgetExpress/my-app/app/(tabs)/profile.tsx');
fix('frontend/WinkgetExpress/my-app/app/(tabs)/help.tsx');
