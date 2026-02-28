import { escapeHtml, escapeAttribute } from "../../utils/html-escape.js";

describe("html-escape utility", () => {
    describe("escapeHtml", () => {
        test("should escape special HTML characters", () => {
            const input = '<div class="test">Hello & "World"\'</div>';
            const expected = '&lt;div class=&quot;test&quot;&gt;Hello &amp; &quot;World&quot;&#39;&lt;/div&gt;';
            expect(escapeHtml(input)).toBe(expected);
        });

        test("should return non-string inputs as-is", () => {
            expect(escapeHtml(123)).toBe(123);
            expect(escapeHtml(null)).toBe(null);
            expect(escapeHtml(undefined)).toBe(undefined);
            expect(escapeHtml({})).toEqual({});
        });

        test("should handle empty string", () => {
            expect(escapeHtml("")).toBe("");
        });
    });

    describe("escapeAttribute", () => {
        test("should escape special characters for HTML attributes", () => {
            const input = '<div class="test">Hello & "World"\'</div>';
            const expected = '&lt;div class=&quot;test&quot;&gt;Hello &amp; &quot;World&quot;&#x27;&lt;/div&gt;';
            expect(escapeAttribute(input)).toBe(expected);
        });

        test("should return non-string inputs as-is", () => {
            expect(escapeAttribute(123)).toBe(123);
        });

        test("should handle empty string", () => {
            expect(escapeAttribute("")).toBe("");
        });
    });
});
