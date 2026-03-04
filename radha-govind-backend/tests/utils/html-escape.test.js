import { escapeHtml, escapeAttribute } from "../../utils/html-escape.js";

describe("html-escape utility", () => {
    describe("escapeHtml", () => {
        test("should escape & < > \" '", () => {
            expect(escapeHtml('<div>&"\'</div>')).toBe('&lt;div&gt;&amp;&quot;&#39;&lt;/div&gt;');
        });

        test("should return non-string inputs as-is", () => {
            expect(escapeHtml(123)).toBe(123);
            expect(escapeHtml(null)).toBe(null);
            expect(escapeHtml(undefined)).toBe(undefined);
        });

        test("should handle empty string", () => {
            expect(escapeHtml("")).toBe("");
        });

        test("should escape only the characters in the map", () => {
            expect(escapeHtml("hello world")).toBe("hello world");
        });
    });

    describe("escapeAttribute", () => {
        test("should escape special characters for HTML attributes", () => {
            expect(escapeAttribute('href="test"')).toBe("href=&quot;test&quot;");
            expect(escapeAttribute("it's")).toBe("it&#x27;s");
            expect(escapeAttribute("<b>")).toBe("&lt;b&gt;");
        });

        test("should return non-string inputs as-is", () => {
            expect(escapeAttribute(42)).toBe(42);
        });

        test("should handle empty string", () => {
            expect(escapeAttribute("")).toBe("");
        });
    });
});
