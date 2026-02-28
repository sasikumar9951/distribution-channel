import { execSync } from 'node:child_process';
import fs from 'node:fs';

try {
    const output = execSync('node --experimental-vm-modules node_modules/jest/bin/jest.js tests/routes/quotation.test.js --verbose', {
        encoding: 'utf-8',
        stdio: 'pipe'
    });
    console.log('OUTPUT:', output);
} catch (error) {
    console.error('ERROR STATUS:', error.status);
    console.error('ERROR STDOUT:', error.stdout);
    console.error('ERROR STDERR:', error.stderr);
    fs.writeFileSync('full-error-log.txt', error.stderr + '\n' + error.stdout);
}
