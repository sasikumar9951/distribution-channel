import { execSync } from 'node:child_process';
import fs from 'node:fs';

try {
    const output = execSync('node --experimental-vm-modules node_modules/jest/bin/jest.js tests/routes/quotation.test.js --testNamePattern="should handle WhatsApp send failure in notifications"', { encoding: 'utf8' });
    fs.writeFileSync('err2.txt', output);
} catch (error) {
    fs.writeFileSync('err2.txt', error.stdout + '\n' + error.stderr);
}
