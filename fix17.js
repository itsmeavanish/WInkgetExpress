const fs = require('fs');

function extract(f) {
  let c = fs.readFileSync(f, 'utf8');
  let open = 0;
  let close = 0;
  for(let i=0; i<c.length; i++) {
    if(c[i] === '{') open++;
    if(c[i] === '}') close++;
  }
  console.log(f + " { = " + open + ", } = " + close);
}
extract('frontend/WinkgetExpress/my-app/app/(tabs)/home.tsx');
extract('frontend/WinkgetExpress/my-app/app/(tabs)/profile.tsx');
extract('frontend/WinkgetExpress/my-app/app/(tabs)/help.tsx');
extract('frontend/WinkgetExpress/my-app/app/(tabs)/earnings.tsx');
