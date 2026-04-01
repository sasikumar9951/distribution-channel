import fs from "fs";

function checkBraces(filename) {
  const content = fs.readFileSync(filename, "utf8");
  let braces = 0;
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (let j = 0; j < line.length; j++) {
      if (line[j] === "{") braces++;
      if (line[j] === "}") {
        braces--;
        if (braces < 0) {
          console.log(`Extra closing brace found at ${filename}:${i + 1}:${j + 1}`);
          // Reset count to continue searching
          braces = 0;
        }
      }
    }
  }
}

checkBraces("index.js");
checkBraces("routes/freight.js");
checkBraces("routes/products.js");
checkBraces("routes/quotation.js");
console.log("Brace check finished.");
