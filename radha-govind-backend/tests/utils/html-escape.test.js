import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { escapeHtml, escapeAttribute } = require("../../utils/html-escape.js");

describe("html-escape utility", () => {
    describe("escapeHtml", () => {
        test("should escape special HTML characters", () => {
            expect(escapeHtml('<div>&"\'</div>')).toBe('&lt;div&gt;&amp;&quot;&#39;&lt;/div&gt;');
        });

        test("should escape ampersand", () => {
            expect(escapeHtml("a & b")).toBe("a &amp; b");
        });

        test("should escape angle brackets", () => {
            expect(escapeHtml("<script>")).toBe("&lt;script&gt;");
        });

        test("should escape quotes", () => {
            expect(escapeHtml('"quoted"')).toBe("&quot;quoted&quot;");
        });

        test("should return non-string inputs as-is", () => {
            expect(escapeHtml(123)).toBe(123);
            expect(escapeHtml(null)).toBe(null);
            expect(escapeHtml(undefined)).toBe(undefined);
        });

        test("should handle empty string", () => {
            expect(escapeHtml("")).toBe("");
        });
    });

    describe("escapeAttribute", () => {
        test("should escape attribute special characters", () => {
            expect(escapeAttribute('href="test"')).toBe("href=&quot;test&quot;");
        });

        test("should escape single quote in attribute", () => {
            expect(escapeAttribute("it's")).toBe("it&#x27;s");
        });

        test("should return non-string inputs as-is", () => {
            expect(escapeAttribute(42)).toBe(42);
        });

        test("should handle empty string", () => {
            expect(escapeAttribute("")).toBe("");
        });
    });
});
