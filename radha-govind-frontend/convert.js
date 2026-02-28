const fs = require('fs');
let css = fs.readFileSync('src/app/globals.css', 'utf-8');

// Replace standard tailwind import
css = css.replace(/@import\s+['"]tailwindcss['"];/, '@tailwind base;\n@tailwind components;\n@tailwind utilities;');

// Replace custom-variant dark
css = css.replace(/@custom-variant\s+dark\s+\([^)]+\);/g, '');

// Remove @theme block safely
let themeStart = css.indexOf('@theme {');
if (themeStart !== -1) {
    let braces = 0;
    let themeEnd = themeStart + 8;
    for (let i = themeEnd; i < css.length; i++) {
        if (css[i] === '{') braces++;
        if (css[i] === '}') {
            if (braces === 0) {
                themeEnd = i + 1;
                break;
            }
            braces--;
        }
    }
    css = css.slice(0, themeStart) + css.slice(themeEnd);
}

// Process @utility safely
let utilities = [];
let utilityRegex = /@utility\s+([a-zA-Z0-9_-]+)\s*\{/g;
let match;
let newCss = '';
let lastIndex = 0;

while ((match = utilityRegex.exec(css)) !== null) {
    let name = match[1];
    let start = match.index;
    let contentStart = utilityRegex.lastIndex;
    let braces = 0;
    let end = contentStart;

    for (let i = contentStart; i < css.length; i++) {
        if (css[i] === '{') braces++;
        if (css[i] === '}') {
            if (braces === 0) {
                end = i;
                break;
            }
            braces--;
        }
    }

    let content = css.slice(contentStart, end);
    // Indent content properly
    content = content.trim().split('\n').map(line => '    ' + line).join('\n');
    utilities.push(`  .${name} {\n${content}\n  }`);

    newCss += css.slice(lastIndex, start);
    lastIndex = end + 1; // skip the closing brace
}

newCss += css.slice(lastIndex);
css = newCss;

if (utilities.length > 0) {
    css += `\n@layer utilities {\n${utilities.join('\n')}\n}\n`;
}

fs.writeFileSync('src/app/globals.css', css, 'utf-8');
console.log('Conversion done.');
