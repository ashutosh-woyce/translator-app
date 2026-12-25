/* Writes src/assets/licenses.json from the installed dependencies. Run with: npm run licenses */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

const licenses = Object.keys(read('package.json').dependencies).map(name => {
  const folder = path.join('node_modules', name);
  const { version, license, repository } = read(path.join(folder, 'package.json'));
  const file = fs.readdirSync(path.join(root, folder)).find(entry => /^licen[sc]e/i.test(entry));
  const source = (typeof repository === 'string' ? repository : repository?.url) ?? '';
  const text = file
    ? fs.readFileSync(path.join(root, folder, file), 'utf8').trim()
    : `${license}. The package has no license file. Source: ${source}`;
  return { name, version, license, text };
});

fs.writeFileSync(path.join(root, 'src/assets/licenses.json'), `${JSON.stringify(licenses, null, 2)}\n`);
console.log(`${licenses.length} licenses written`);
