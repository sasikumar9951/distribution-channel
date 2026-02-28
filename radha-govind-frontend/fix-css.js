const fs = require('fs');
const file = 'src/app/globals.css';
let content = fs.readFileSync(file, 'utf8');

// The regex looks for words ending in colon, followed by spaces, followed by a valid tailwind class character
// For example: `dark: !fill-gray-400` -> `dark:!fill-gray-400`
// `hover: bg-red-500` -> `hover:bg-red-500`

const regex = /([a-z-]+:)\s+(!?[a-zA-Z0-9_\-\[\]\.\/]+)/g;

let previousContent = '';
while (content !== previousContent) {
    previousContent = content;
    content = content.replace(regex, '$1$2');
}

fs.writeFileSync(file, content);
console.log('Fixed CSS');
