import { execSync } from 'node:child_process';
import fs from 'node:fs';

try {
    const output = execSync('node --experimental-vm-modules node_modules/jest/bin/jest.js tests/routes/quotation.test.js --testNamePattern="should handle recipients as JSON string in send"', { encoding: 'utf8' });
    fs.writeFileSync('err.txt', output);
} catch (error) {
    fs.writeFileSync('err.txt', error.stdout + '\n' + error.stderr);
}
