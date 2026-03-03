import { execSync } from 'node:child_process';
import fs from 'node:fs';

try {
    const output = execSync('node --experimental-vm-modules node_modules/jest/bin/jest.js tests/routes/quotation.test.js --coverage --forceExit', { encoding: 'utf8' });
    fs.writeFileSync('cov.txt', output);
} catch (error) {
    fs.writeFileSync('cov.txt', error.stdout + '\n' + error.stderr);
}
