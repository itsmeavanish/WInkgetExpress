const fs = require('fs');

function revert(filePath) {
  let code = fs.readFileSync(filePath, 'utf8');
  code = code.replace(/\{'\`'\}/g, "'");
  fs.writeFileSync(filePath, code);
}
